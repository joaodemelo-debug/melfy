<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Public discovery lives at `/`, `/funcionalidades` and `/precos`; the protected financial overview lives at `/inicio`; why: visitors can review membership before signing in without exposing private records.
- Public pricing and payment dialogs consume the shared plan configuration; why: membership prices and payment details stay consistent with authenticated upgrades.
- Plan gating lives in src/lib/plans.ts (pure, tested) and is read via usePlan(); why: one source of truth for features per plan.
- Admin rights come only from the user_roles table via has_role(); why: avoid privilege escalation.
- Receipt photos go to the private "receipts" bucket under <user_id>/ and are shown via signed URLs; why: photos are private.
- Shared shell and UI primitives own responsive navigation, touch targets and safe-area spacing; why: consistent phone and desktop behavior without changing financial logic.
- Settings use an index and independent nested pages backed by shared page content; why: each preference area has a direct URL without duplicating behavior.
- Dashboard account filtering stays in `src/lib/dashboard.ts` as pure logic; why: the selected card consistently controls visible movements and stays testable.
- Smart-notification processing stays in the existing melfy-notifications Edge Function; the managed HTTP schedule calls the TanStack route /api/public/jobs/melfy-notifications, which authenticates via authenticateCronRequest and forwards with the service credential; why: minute-level Web Push scheduling stays on the platform's managed scheduler without exposing secrets.
- Subscription payment queries and administrator review stay in `src/lib/payments.ts`; rows use owner/admin access rules and files use `receipts/<user_id>/subscriptions/`; why: preserve privacy and follow the bucket's existing owner-folder policy.
- EscalePay payments are confirmed only by the existing escalepay-webhook Edge Function: payload rules live in the pure `supabase/functions/_shared/escalepay.ts`, which accepts any confirmed (`approved`) payment amount in MZN/MT/MTN when the product ID maps unambiguously via `ESCALEPAY_PRODUCT_CYCLE` (`4940788` → `mensal`, `6142996` → `anual`) and fails for manual review otherwise (never guessing by amount); the subscription is extended only by the service-only `process_escalepay_payment` database function, which matches the buyer against confirmed sign-in emails; why: activation stays atomic, idempotent, promo-safe and independent of user-editable profile data.
- Real-time subscription lifecycle management lives in `src/lib/subscription-agent.ts` (pure, tested) and Postgres RPCs `activate_subscription_cycle` / `run_subscription_agent` (guarded by `is_subscription_agent_authorized()`), triggered by the `subscription-agent` Edge Function via `/api/public/jobs/subscription-agent` (`authenticateCronRequest`); expiration uses exact calendar-month/year anniversary math in `Africa/Maputo` and expired paid rows transition cleanly to Free (`pessoal`, `active`, `expires_at = null`) while recording audit entries in admin-only `subscription_agent_logs`; why: renewals preserve the billing anniversary day, expired plans deactivate automatically without breaking Free RLS access, and clients sync instantly via Supabase Realtime.

