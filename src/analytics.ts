// Google tag of the public site. An inline snippet would be stopped by the
// Content-Security-Policy, so it lives here. Local copies and tests are not counted.
const container = "GTM-PR2SVMBD";
if (/^(www\.)?lotm\.world$/.test(location.hostname)) {
  const layer: unknown[] = ((
    window as unknown as { dataLayer?: unknown[] }
  ).dataLayer ??= []);
  // Google reads the arguments object itself, a plain array is ignored.
  const gtag: (...args: unknown[]) => void = function () {
    layer.push(arguments);
  };
  gtag("js", new Date());
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://www.googletagmanager.com/gtm.js?id=" + container;
  document.head.append(script);
}
export {};
