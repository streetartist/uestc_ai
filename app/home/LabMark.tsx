export function LabMark() {
  return <svg width="36" height="36" viewBox="-20 -20 40 40" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
    {Array.from({ length: 12 }, (_, i) => (
      <ellipse key={i} rx="7.5" ry="13" cx="0" cy="-5" transform={`rotate(${i * 30}) rotate(35 0 -5)`} />
    ))}
  </svg>;
}
