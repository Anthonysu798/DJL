/// Legal facts the code cannot prove. Each stays a visible marker until the
/// operator fills it in before an App Store or Play submission.
abstract final class LegalFill {
  static const operatorName = '[TO FILL: operator legal name]';
  static const operatorAddress = '[TO FILL: operator address]';
  static const governingLaw = '[TO FILL: governing law and courts]';
  static const effectiveDate = '[TO FILL: effective date]';
  static const humanReviewAndTraining =
      '[TO FILL: whether people review chats and whether chats train models]';
  static const subprocessors = '[TO FILL: subprocessors]';
  static const processingCountries = '[TO FILL: processing countries]';
  static const retention = '[TO FILL: retention and backup periods]';
  static const billingTerms = '[TO FILL: refunds, renewals and credit expiry]';
  static const privacyRequests =
      '[TO FILL: privacy-request process and response time]';
  // The repo has both a Cloudflare Worker (apps/remote-relay/wrangler.jsonc)
  // and a workerd-on-VPS package (apps/remote-relay/vps/README.md); which one
  // serves api.slcor.com is not provable from the code.
  static const relayHosting = '[TO FILL: relay hosting provider and country]';
}
