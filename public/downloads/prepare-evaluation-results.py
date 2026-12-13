"""Build an import manifest without loading large evidence files into memory.

Directory layout: ROOT/<submission_version_id>/result.json plus evidence files.
Start result.json from the review page's template, then fill measured episodes.
Existing files/size/hash entries are rebuilt from the actual evidence files.
Usage: python prepare-evaluation-results.py ROOT --output batch.json
"""
import argparse
import hashlib
import json
from pathlib import Path


def build(root):
    results = []
    for directory in sorted(root.iterdir()):
        if not directory.is_dir() or directory.is_symlink():
            continue
        source = directory / "result.json"
        if not source.is_file() or source.is_symlink():
            continue
        result = json.loads(source.read_text(encoding="utf-8-sig"))
        if result.get("submission_version_id") != directory.name:
            raise ValueError(f"{directory.name}: directory must match submission_version_id")
        if not isinstance(result.get("episodes"), list):
            raise ValueError(f"{directory.name}: episodes must be a list (may be partial)")
        files = []
        for file in sorted(directory.iterdir()):
            if file == source:
                continue
            if file.is_symlink() or not file.is_file():
                raise ValueError(f"{directory.name}/{file.name}: use flat evidence files, no symlinks")
            size = file.stat().st_size
            if size > 16 * 1024**3 or len(file.name) > 100 or file.name == "result-manifest.json":
                raise ValueError(f"{directory.name}/{file.name}: unsupported evidence name or size")
            with file.open("rb") as stream:
                digest = hashlib.file_digest(stream, "sha256").hexdigest()
            files.append({"name": file.name, "size": size, "sha256": digest})
        if len(files) > 256 or sum(file["size"] for file in files) > 64 * 1024**3:
            raise ValueError(f"{directory.name}: too much evidence for one result")
        results.append({**result, "files": files})
    if not 1 <= len(results) <= 100:
        raise ValueError("Include 1-100 work directories with a result.json each")
    return {"results": results}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("--output", type=Path, default=Path("batch.json"))
    args = parser.parse_args()
    manifest = build(args.root.resolve(strict=True))
    encoded = json.dumps(manifest, ensure_ascii=False, allow_nan=False, indent=2)
    if len(encoded.encode("utf-8")) > 8 * 1024 * 1024:
        raise ValueError("Manifest exceeds 8 MiB; put per-sample results in evidence files")
    args.output.write_text(encoded, encoding="utf-8")
    print(f"Prepared {len(manifest['results'])} works: {args.output}")


if __name__ == "__main__":
    main()
