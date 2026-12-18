export function installHarness<Row>(
  name: string,
  mount: (host: HTMLElement, rows: Row[]) => void,
): void
