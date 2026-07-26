# Requirements Document

## Introduction

The DC Facts App is a Node.js Single Page Application (SPA) that presents random facts about Washington DC to users. Facts are stored statically in a local data file. Users can navigate through facts using a "Next" button, click on a fact to reveal its cited sources, and enjoy visually rich backgrounds — a default Capitol Hill image for the application and individual images per fact where available.

## Glossary

- **App**: The DC Facts single-page application served by the Node.js backend.
- **Fact**: A discrete piece of information about Washington DC, stored in the local data file.
- **Fact_Store**: The local static data file (e.g., JSON) that contains all facts, their source references, and associated image paths.
- **Fact_Card**: The UI component that displays the current fact's text and background image.
- **Source_Panel**: The UI component that reveals the list of sources for the currently displayed fact.
- **Navigation_Control**: The UI element (the "Next" button) used to advance to a different fact.
- **Background_Image**: The image rendered behind a Fact_Card — either a fact-specific image or the default Capitol Hill image.

---

## Requirements

### Requirement 1: Display a Random Fact on Load

**User Story:** As a visitor, I want to see a random Washington DC fact when I open the app, so that I get an engaging starting experience.

#### Acceptance Criteria

1. WHEN the App is loaded in a browser, THE App SHALL select a Fact using uniform random selection across all available Facts in the Fact_Store before rendering any Fact_Card content.
2. WHEN the App has completed Fact selection on load, THE Fact_Card SHALL display the selected Fact's text as the primary visible text element on the card.
3. WHEN the App has completed Fact selection on load and the selected Fact has an associated image, THE Fact_Card SHALL render the Fact's image as the Background_Image covering the full area of the Fact_Card.
4. WHEN the App has completed Fact selection on load and the selected Fact does not have an associated image, THE Fact_Card SHALL render the default Capitol Hill image as the Background_Image covering the full area of the Fact_Card.
5. IF the Fact_Store contains no valid Facts, THEN THE App SHALL display a descriptive error message instead of a Fact_Card.

---

### Requirement 2: Navigate to the Next Fact

**User Story:** As a visitor, I want to click a "Next" button to see a different fact, so that I can browse multiple facts in one session.

#### Acceptance Criteria

1. THE App SHALL display a Navigation_Control labeled "Next" at all times.
2. WHEN the user activates the Navigation_Control, THE App SHALL select and display a new Fact from the Fact_Store within 300ms of the user activating the Navigation_Control.
3. WHEN the user activates the Navigation_Control, THE App SHALL select a Fact different from the currently displayed Fact, provided the Fact_Store contains more than one Fact.
4. IF the Fact_Store contains exactly one Fact, THEN THE App SHALL display that same Fact when the Navigation_Control is activated (no change in content).
5. WHEN the user activates the Navigation_Control, THE Source_Panel SHALL be hidden if it was previously visible.
6. WHEN the user activates the Navigation_Control and the new Fact has an associated image, THE Fact_Card SHALL update the Background_Image to the new Fact's image.
7. WHEN the user activates the Navigation_Control and the new Fact does not have an associated image, THE Fact_Card SHALL display the default Capitol Hill Background_Image.

---

### Requirement 3: Reveal Fact Sources

**User Story:** As a visitor, I want to click on a fact to see its sources, so that I can verify the information and learn more.

#### Acceptance Criteria

1. WHEN the user clicks the Fact_Card and the current Fact has source references, THE App SHALL show the Source_Panel for the currently displayed Fact.
2. WHEN the user clicks the Fact_Card and the Source_Panel is already visible, THE App SHALL hide the Source_Panel.
3. WHEN the Source_Panel is displayed, THE Source_Panel SHALL list all source references associated with the current Fact, with each source reference rendered as a separate list item.
4. WHEN the Source_Panel is displayed and a source reference contains a URL, THE Source_Panel SHALL render the URL as a navigable hyperlink that opens in a new browser tab, with a non-empty label derived from the source title or URL.
5. WHEN the Source_Panel is displayed and a source reference does not contain a URL, THE Source_Panel SHALL render the source reference as plain text showing the source title or description text.
6. WHEN the user clicks the Fact_Card and the current Fact has no source references, THE App SHALL display a Source_Panel with a message stating no sources are available.
7. WHEN the user navigates to a different Fact while the Source_Panel is visible, THE App SHALL hide the Source_Panel.

---

### Requirement 4: Static Fact Data Storage

**User Story:** As a developer, I want all facts stored in a local static file, so that the application has no external data dependencies at runtime.

#### Acceptance Criteria

1. THE Fact_Store SHALL be a local file bundled with the application and accessible at runtime without network requests.
2. THE Fact_Store SHALL contain at least 10 distinct Facts about Washington DC, and fact texts SHALL NOT duplicate each other.
3. EACH Fact in the Fact_Store SHALL include: a unique identifier (1–100 characters), the fact text (1–1000 characters), zero or more source references (each 1–500 characters), and an optional image path (1–500 characters if present).
4. WHEN the App starts, THE App SHALL load all Facts from the Fact_Store before any Fact_Card is displayed.
5. IF the Fact_Store file is missing or cannot be parsed, THEN THE App SHALL display a descriptive error message to the user instead of the Fact_Card, and no Fact_Card content shall be shown.
6. IF a Fact in the Fact_Store is missing required fields (identifier or fact text), THEN THE App SHALL exclude that Fact from the collection and display to the user how many Facts were skipped due to validation failure.

---

### Requirement 5: Visual Design — Backgrounds and Layout

**User Story:** As a visitor, I want the app to look visually appealing with Washington DC imagery, so that the experience feels immersive and thematic.

#### Acceptance Criteria

1. THE App SHALL include a default Background_Image of the Washington DC Capitol Hill.
2. WHEN no Fact-specific image is available, THE Fact_Card SHALL display the Capitol Hill Background_Image behind the fact text.
3. THE Fact_Card SHALL render fact text with a minimum contrast ratio of 4.5:1 against the Background_Image, conforming to WCAG 2.1 AA.
4. THE App SHALL be a single-page layout with no page reloads during normal user interaction.
5. IF a Background_Image fails to load, THEN THE Fact_Card SHALL display the default Capitol Hill Background_Image as a fallback, maintaining a minimum contrast ratio of 4.5:1 for the fact text.

---

### Requirement 6: Node.js Server and SPA Delivery

**User Story:** As a developer, I want the app served by a Node.js backend, so that it runs consistently across environments without a separate build step for the server.

#### Acceptance Criteria

1. THE App SHALL be served by a Node.js HTTP server.
2. WHEN a browser requests the root path ("/"), THE Node.js server SHALL return the SPA's HTML entry point with HTTP status 200.
3. WHEN a browser requests a static asset (CSS, JavaScript, image), THE Node.js server SHALL serve the asset from the local file system with the correct MIME type and HTTP status 200.
4. WHEN a browser requests a static asset path that does not exist, THE Node.js server SHALL return HTTP status 404.
5. THE Node.js server SHALL listen on the port specified by the PORT environment variable; IF the PORT environment variable is not set, THE Node.js server SHALL default to port 3000.
6. WHEN a browser requests any path not matching a static asset, THE Node.js server SHALL return the SPA HTML entry point to support client-side routing.
7. IF the Node.js server encounters an unhandled error during startup, THEN THE Node.js server SHALL log the error details to the console and exit with a non-zero status code.
