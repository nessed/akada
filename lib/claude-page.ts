import { SITE_URL } from './site-url';

/**
 * Where "use Claude for this" leads, from anywhere in the app. One constant
 * so onboarding, Today and every copied prompt send a student to the same
 * explanation.
 */
export const CLAUDE_PAGE = '/claude';

export const CONNECTOR_NAME = 'Akada';
export const CONNECTOR_URL = `${SITE_URL}/api/mcp`;

/**
 * Akada's slug in Claude's connector directory, once it is listed there
 * (docs/claude-directory.md is the submission). Null until then. Setting it
 * is the whole switch: every "Open Akada in Claude" goes to the listing and
 * the steps drop to two.
 */
export const DIRECTORY_SLUG = null as string | null;

/**
 * Opens Claude at Akada. Before the listing that is Claude's own "Add custom
 * connector" form with the name and address filled in, the link Claude's docs
 * give for a connector that is not in the directory, so there is nothing to
 * find or paste.
 */
export const ADD_TO_CLAUDE_URL = DIRECTORY_SLUG
  ? `https://claude.ai/directory/connectors/${DIRECTORY_SLUG}`
  : `https://claude.ai/customize/connectors?${new URLSearchParams({
      modal: 'add-custom-connector',
      connectorName: CONNECTOR_NAME,
      connectorUrl: CONNECTOR_URL,
    })}`;
