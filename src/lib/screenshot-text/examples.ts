// Loads the sample screenshots of "Try an example" (public/examples/screenshots/) as File objects, so they go
// through the same upload path as the user's own files.
import { EXAMPLE_SCREENSHOT_FILES, EXAMPLE_SCREENSHOTS_PATH } from './content';

export async function loadExampleScreenshots(): Promise<File[]> {
  return Promise.all(
    EXAMPLE_SCREENSHOT_FILES.map(async (name) => {
      const response = await fetch(`${EXAMPLE_SCREENSHOTS_PATH}/${name}`);
      if (!response.ok) throw new Error(`Could not load the example screenshot ${name} (${response.status})`);
      const blob = await response.blob();
      return new File([blob], name, { type: blob.type || 'image/jpeg' });
    }),
  );
}
