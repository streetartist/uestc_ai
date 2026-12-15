from __future__ import annotations

import mimetypes
from functools import lru_cache
from io import BytesIO
from pathlib import Path

from flask import Blueprint, current_app, jsonify, request, send_file, send_from_directory
from PIL import Image, ImageOps
from werkzeug.utils import safe_join

from ..extensions import db
from ..models import Content, MarkdownAsset, new_id
from ..security import current_user, require_user
from ..uploading import file_extension, original_filename, save_with_limit
from ..utils import audit


markdown_assets_bp = Blueprint("markdown_assets", __name__)

IMAGE_EXTENSIONS = {"gif", "jpeg", "jpg", "png", "webp"}
DOCUMENT_EXTENSIONS = {"csv", "docx", "json", "md", "pdf", "pptx", "txt", "xlsx", "zip"}
ALLOWED_EXTENSIONS = IMAGE_EXTENSIONS | DOCUMENT_EXTENSIONS
CONTENT_TYPES = {
    "csv": "text/csv",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "gif": "image/gif",
    "jpeg": "image/jpeg",
    "jpg": "image/jpeg",
    "json": "application/json",
    "md": "text/markdown",
    "pdf": "application/pdf",
    "png": "image/png",
    "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "txt": "text/plain",
    "webp": "image/webp",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "zip": "application/zip",
}


@markdown_assets_bp.post("/markdown-assets")
@require_user()
def upload_markdown_asset():
    user = current_user()
    file = request.files.get("file")
    if not file or not file.filename:
        return jsonify({"error": "file is required"}), 400

    display_name = original_filename(file.filename)
    extension = file_extension(display_name)
    if not display_name or extension not in ALLOWED_EXTENSIONS:
        return jsonify({"error": "markdown asset type is not allowed"}), 400

    asset_id = new_id()
    storage_name = f"markdown-{asset_id}.{extension}"
    target = Path(current_app.config["UPLOAD_FOLDER"]) / storage_name
    size_limit = int(current_app.config["MARKDOWN_ASSET_MAX_SIZE"])
    try:
        size = save_with_limit(file.stream, target, size_limit)
    except ValueError:
        return jsonify({"error": "markdown asset exceeds size limit", "limit": size_limit}), 413

    content_type = CONTENT_TYPES.get(extension) or mimetypes.guess_type(display_name)[0] or "application/octet-stream"
    asset = MarkdownAsset(
        id=asset_id,
        uploaded_by=user.id,
        original_name=display_name,
        storage_name=storage_name,
        content_type=content_type,
        size=size,
        kind="image" if extension in IMAGE_EXTENSIONS else "file",
        visibility="private" if request.form.get("scope") == "contribution" else "public",
    )
    db.session.add(asset)
    db.session.flush()
    audit("markdown_asset.uploaded", "markdown_asset", asset.id, {"name": display_name, "size": size})
    db.session.commit()
    return jsonify(asset.to_dict()), 201


# Bound the dimensions, encoder work and cache size independently of query input.
# (maximum bounds, WebP quality, byte limit). Never cache an access decision.
_PREVIEWS = {
    "thumb": ((512, 512), 78, 160 * 1024),
    "card": ((800, 800), 82, 320 * 1024),
    "reader": ((1080, 1350), 80, 384 * 1024),
    "article": ((1440, 1920), 86, 512 * 1024),
}


@lru_cache(maxsize=48)
def _preview_webp(path: str, mtime_ns: int, size: int, variant: str) -> bytes | None:
    bounds, quality, limit = _PREVIEWS[variant]
    if size <= 16 * 1024:
        return None
    try:
        with Image.open(path, formats=("JPEG", "PNG", "WEBP", "GIF")) as image:
            if image.width * image.height > 16_000_000 or getattr(image, "is_animated", False):
                return None
            # Resize before transposing so we never need a full-size rotated copy.
            rotated = image.getexif().get(274) in (5, 6, 7, 8)
            image.thumbnail(bounds[::-1] if rotated else bounds, Image.Resampling.LANCZOS)
            output = BytesIO()
            ImageOps.exif_transpose(image).save(output, "WEBP", quality=quality, method=4)
            if output.tell() < min(size, limit):
                return output.getvalue()
    except (OSError, SyntaxError, ValueError, Image.DecompressionBombError):
        # A malformed or unsupported upload must not break article listings.
        return None
    return None


def _preview_response(asset: MarkdownAsset, variant: str):
    path = safe_join(current_app.config["UPLOAD_FOLDER"], asset.storage_name)
    if path is None:
        return None
    try:
        stat = Path(path).stat()
    except OSError:
        return None
    data = _preview_webp(path, stat.st_mtime_ns, stat.st_size, variant)
    if data is None:
        return None
    return send_file(
        BytesIO(data), mimetype="image/webp", download_name=f"{asset.id}-{variant}.webp",
        max_age=86400, etag=f"{asset.id}-{stat.st_mtime_ns}-{variant}", last_modified=stat.st_mtime,
    )


@markdown_assets_bp.get("/markdown-assets/<asset_id>")
def serve_markdown_asset(asset_id: str):
    asset = db.session.get(MarkdownAsset, asset_id)
    if not asset:
        return jsonify({"error": "markdown asset not found"}), 404
    if asset.visibility == "private":
        user = current_user()
        allowed = user and (user.id == asset.uploaded_by or user.role in {"admin", "organizer", "editor"})
        if not allowed:
            # Exact asset UUIDs may only be disclosed by a published contribution.
            allowed = Content.query.filter(Content.status == "published", Content.body_md.contains(f"/api/markdown-assets/{asset.id}")).first() is not None
        if not allowed:
            return jsonify({"error": "markdown asset not found"}), 404
    response = None
    variant = request.args.get("preview", "")
    if asset.kind == "image" and variant in _PREVIEWS:
        response = _preview_response(asset, variant)
    if response is None:
        response = send_from_directory(
            current_app.config["UPLOAD_FOLDER"],
            asset.storage_name,
            as_attachment=asset.kind != "image",
            download_name=asset.original_name,
            mimetype=asset.content_type,
            max_age=86400,
        )
    response.headers["X-Content-Type-Options"] = "nosniff"
    if asset.visibility == "private":
        response.headers["Cache-Control"] = "private, no-store"
    return response
