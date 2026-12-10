const FALLBACK_CODE = 500;

export type ErrorDefinition = {
 code: number;
 icon: string;
 title: string;
 description: string;
 suggestions: string[];
};

export const ERROR_DEFINITIONS: ReadonlyArray<ErrorDefinition> = [
 {
  code: 400,
  icon: 'i-tabler-exclamation-circle',
  title: 'Bad Request',
  description: 'The request could not be understood by the server.',
  suggestions: ['Check the URL for typos', 'Clear your browser cache', 'Try refreshing the page']
 },
 {
  code: 401,
  icon: 'i-tabler-lock',
  title: 'Authentication Required',
  description: 'You need to sign in to access this page.',
  suggestions: [
   'Sign in with your Discord account',
   'Check if your session has expired',
   'Ensure cookies are enabled'
  ]
 },
 {
  code: 403,
  icon: 'i-tabler-shield-x',
  title: 'Access Denied',
  description: 'You do not have permission to access this resource.',
  suggestions: [
   'Contact a server administrator',
   'Verify you have the correct permissions',
   'Try accessing a different server'
  ]
 },
 {
  code: 404,
  icon: 'i-tabler-ghost-2',
  title: 'Page Not Found',
  description: 'The page you are looking for does not exist or has been moved.',
  suggestions: ['Check the URL for typos', 'Return to the homepage', 'Use the navigation menu']
 },
 {
  code: 429,
  icon: 'i-tabler-clock-pause',
  title: 'Too Many Requests',
  description: 'You are sending requests faster than allowed.',
  suggestions: [
   'Wait a few moments before trying again',
   'Reduce the frequency of your requests',
   'Check if you are running any automated scripts'
  ]
 },
 {
  code: 500,
  icon: 'i-tabler-server-off',
  title: 'Server Error',
  description: 'Something went wrong on our end.',
  suggestions: [
   'Try refreshing the page',
   'Come back in a few minutes',
   'Report this issue if it persists'
  ]
 },
 {
  code: 503,
  icon: 'i-tabler-tool',
  title: 'Service Unavailable',
  description: 'We are currently performing maintenance.',
  suggestions: ['Check our status page', 'Follow us for updates', 'Try again in a few minutes']
 }
];

const fallback =
 ERROR_DEFINITIONS.find((item) => item.code === FALLBACK_CODE) ?? ERROR_DEFINITIONS[0];

// An unlisted 4xx is the request's fault, not the server's. Kept out of ERROR_DEFINITIONS,
// which the error pages list and the design check catalogue show as rows.
const clientFallback: ErrorDefinition = {
 code: 400,
 icon: 'i-tabler-exclamation-circle',
 title: 'Request Refused',
 description: 'The server refused this request.',
 suggestions: ['Check the URL for typos', 'Go back and try another way']
};

export const getErrorDefinition = (status: number): ErrorDefinition => {
 return (
  ERROR_DEFINITIONS.find((item) => item.code === status) ??
  (status >= 400 && status < 500 ? clientFallback : fallback)
 );
};
