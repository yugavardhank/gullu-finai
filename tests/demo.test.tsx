import { test, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Demo } from "../src/Demo";
test("sandbox waits for confirmation before quoting", () => {
  const html = renderToStaticMarkup(<Demo />);
  expect(html).toContain("Demo");
  expect(html).toContain("Speak to Gullu");
  expect(html).not.toContain("data-verdict");
});
