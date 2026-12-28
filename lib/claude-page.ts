import { SITE_URL } from './site-url';

/**
 * Where "use Claude for this" leads, from anywhere in the app. One constant
 * so onboarding, Today and every copied prompt send a student to the same
 * explanation.
 */
export const CLAUDE_PAGE = '/claude';

/** Claude's own page for adding a connector. */
export const CLAUDE_CONNECTORS_URL = 'https://claude.ai/customize/connectors';

/**
 * What a student pastes into Claude. Akada is not in Claude's public
 * directory, so searching for it there finds nothing: it is added by this
 * address. If it is ever listed, `ConnectSteps` is the one place to change.
 */
export const CONNECTOR_NAME = 'Akada';
export const CONNECTOR_URL = `${SITE_URL}/api/mcp`;
