import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { Site } from "./App";
export function render(path: string) {
  return renderToString(
    <MemoryRouter initialEntries={[path]}>
      <Site />
    </MemoryRouter>,
  );
}
export { pageMetadata, canonicalPath } from "./page-metadata";
