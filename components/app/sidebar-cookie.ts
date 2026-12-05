/**
 * The cookie the sidebar's collapsed state lives in.
 *
 * Its own module so the server layout and the client sidebar agree on the
 * name without the layout having to import the client component's bundle.
 */
export const SIDEBAR_COOKIE = "sidebar-collapsed";
