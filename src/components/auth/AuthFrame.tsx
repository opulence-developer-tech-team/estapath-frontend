import AppLogo from "@/components/shared/AppLogo";
import Icon from "@/components/shared/Icon";
import { authPanelContent } from "@/resources/auth";
import { AuthFrameProps } from "@/types/auth";

// Every account page (sign-in, sign-up, verify email, forgot and reset
// password, accept invitation) and the staff console's sign-in (UI-M C).
// - From 1024 px: split. A brand-green panel (white text 7.6:1, the light
//   tint #e6f0ec 6.7:1) with the logo, the tagline and three value points;
//   the form on the right.
// - 640–1023 px: a brand band above the form (data-auth-tablet="band"). The
//   narrower side panel is the alternative (data-auth-tablet="panel"); both
//   are in the design shots, the band is used.
// - Phones: no panel; the logo and the tagline above the form, nothing
//   heavy to load.
export default function AuthFrame({ children, staff = false }: AuthFrameProps) {
  const title = staff ? authPanelContent.staffTitle : authPanelContent.title;
  const text = staff ? authPanelContent.staffText : authPanelContent.text;
  const quote = staff ? null : authPanelContent.quote;
  return (
    <div
      data-ui-m
      data-auth-tablet="band"
      className="min-h-dvh sm:max-lg:flex sm:max-lg:flex-col lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] authpanel:sm:max-lg:grid authpanel:sm:max-lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
    >
      <aside className="hidden flex-col gap-6 bg-c1a5c48 p-8 text-cffffff sm:flex lg:justify-between lg:p-12 authpanel:justify-between">
        <AppLogo onDark height={36} />
        <div className="flex max-w-lg flex-col gap-4">
          <p className="text-headline-s font-inter-700 tracking-tight lg:text-headline-m">{title}</p>
          <p className="text-body-l text-ce6f0ec">{text}</p>
          {!staff && (
            <ul aria-label={authPanelContent.pointsLabel} className="mt-2 grid gap-3 sm:max-lg:grid-cols-3 authpanel:sm:max-lg:grid-cols-1">
              {authPanelContent.points.map((point) => (
                <li key={point.text} className="flex items-center gap-3 text-title-m font-inter-600">
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-c12 bg-cffffff/15">
                    <Icon name={point.icon} className="size-5" />
                  </span>
                  {point.text}
                </li>
              ))}
            </ul>
          )}
        </div>
        {/* The customer quote's place: shown once a real customer agrees to
            be quoted (authPanelContent.quote); empty until then. */}
        {quote && (
          <figure className="max-w-lg border-l-2 border-cf3a64b pl-4">
            <blockquote className="text-body-l">“{quote.text}”</blockquote>
            <figcaption className="mt-2 text-body-m text-ce6f0ec">
              {quote.name}, {quote.company}
            </figcaption>
          </figure>
        )}
        {!staff && <p className="hidden text-body-m text-ce6f0ec lg:block authpanel:block">{authPanelContent.footer}</p>}
      </aside>
      <main className="flex flex-1 flex-col items-center px-4 py-8 sm:px-8 sm:py-12 lg:justify-center lg:px-12 authpanel:justify-center">
        <div className="mb-6 flex flex-col items-center gap-2.5 sm:hidden">
          <AppLogo />
          {!staff && <p className="max-w-xs text-center text-c14 text-c5b6b80">{authPanelContent.title}</p>}
        </div>
        {children}
      </main>
    </div>
  );
}
