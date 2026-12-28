import { Badge } from "@mantine/core";

import { resultInfo } from "../status";

/** The judge's verdict on one field, as a symbol and a word. */
export function ResultMark({ result }: { result: string }) {
  const info = resultInfo(result);
  return (
    <Badge color={info.color} variant="light" size="sm" style={{ flexShrink: 0 }}>
      {info.symbol} {info.label}
    </Badge>
  );
}

/** Whether every scored field of an answer is right. */
export function PassedMark({
  passed,
  right,
  scored,
}: {
  passed: boolean | null;
  right: number | null;
  scored: number | null;
}) {
  if (passed === null || right === null || scored === null) {
    return (
      <Badge color="gray" variant="light" size="sm">
        Not judged
      </Badge>
    );
  }
  return (
    <Badge color={passed ? "green" : "red"} variant="light" size="sm">
      {passed ? "✓" : "✗"} {right} of {scored} right
    </Badge>
  );
}
