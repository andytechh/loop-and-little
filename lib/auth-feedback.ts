type AuthIssue={code?:string;status?:number};

export function authProblem(error:AuthIssue,fallback:string){
 switch(error.code){
  case 'over_email_send_rate_limit': return 'The shop has reached its email sending limit. Wait up to an hour before requesting another email. Already confirmed? Sign in instead.';
  case 'over_request_rate_limit': return 'Too many attempts in a short time. Wait a moment and try again.';
  case 'email_address_not_authorized': return 'The shop’s test email sender cannot email this address. Use an authorized test address or ask the shop to enable customer emails.';
  case 'email_address_invalid':
  case 'validation_failed': return 'Check the email address and the form fields, then try again.';
  case 'weak_password': return 'Choose a stronger password. Try a longer passphrase with some numbers or symbols.';
  case 'signup_disabled':
  case 'email_provider_disabled': return 'Email signup is turned off for this shop.';
  case 'captcha_failed': return 'The verification check did not pass. Reload and try again.';
  case 'email_exists':
  case 'user_already_exists': return 'If you already have an account, sign in or reset your password instead.';
  default: return error.status===429?'Too many attempts. Wait a moment and try again.':fallback;
 }
}
