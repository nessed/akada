import { SITE_URL } from './site-url';

/**
 * Where "use Claude for this" leads, from anywhere in the app. One constant
 * so onboarding, Today and every copied prompt send a student to the same
 * explanation.
 */
export const CLAUDE_PAGE = '/claude';

export const CONNECTOR_NAME = 'Akada';
export const CONNECTOR_URL = `${SITE_URL}/api/mcp`;
/** The address as Claude's own form shows it, to check against. */
export const CONNECTOR_HOST = new URL(CONNECTOR_URL).host;

/** An empty chat, for a message that has just been copied. */
export const CLAUDE_NEW_CHAT = 'https://claude.ai/new';

/**
 * How long all of setup takes. The landing page, setup, the guide and the
 * Claude page each used to give their own figure (two minutes, five, ten).
 * Reads on from "takes".
 */
export const SETUP_TIME = "about 5 minutes if you have Claude, 10 if you don't";

/**
 * Akada's slug in Claude's connector directory, once it is listed there
 * (docs/claude-directory.md is the submission). Null until then. Setting it
 * is the whole switch: every "Open Claude" goes to the listing, the warning
 * goes from the connect sheet and the buttons to press get fewer.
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

/**
 * What to press once Claude is open, in order, in the words on the buttons.
 * The last two are on Akada's own page (app/api/mcp/authorize).
 */
export interface ConnectPress {
  press: string;
  /** What is on the page around the button, when it looks like it is not for a student. */
  seen?: string;
}

export const CONNECT_PRESSES: ConnectPress[] = DIRECTORY_SLUG
  ? [{ press: 'Connect to Claude' }, { press: 'Your Akada password' }, { press: 'Allow connection' }]
  : [
      { press: 'Continue', seen: 'The page says Add custom connector and Server URL. The boxes are already filled in. Leave them.' },
      { press: 'Add', seen: 'It says Unverified. That is the warning.' },
      { press: 'Connect' },
      { press: 'Your Akada password' },
      { press: 'Allow connection' },
    ];
