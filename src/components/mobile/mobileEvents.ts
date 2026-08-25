// Lightweight event-name constants shared between the mobile shell and App.
// Kept in their own module so consumers (App entry chunk) do not pull the
// entire MobileModelTerminal implementation just for these strings.
export const MOBILE_SELECT_MODEL_EVENT = 'mobile-select-model';
export const OPEN_MODEL_DOCS_EVENT = 'open-model-docs';
