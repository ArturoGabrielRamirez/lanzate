# Auth Flows Polish

Polish and fix the existing authentication flows. The auth feature has a lot already implemented (reset password, change password, change email, email-confirmed handler, setup password for OAuth users), but there are known issues: the email-confirmed page has a hardcoded black layout inconsistent with the app theme, SecurityPageContent tests are failing because the component signature doesn't match what tests expect, and there may be end-to-end flow gaps to verify and fix.
