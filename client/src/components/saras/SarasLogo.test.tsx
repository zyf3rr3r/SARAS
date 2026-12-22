import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AuthLayout from "@/components/auth/AuthLayout";
import { SARAS_TITLE, SMCC_LOGO } from "@/lib/constants";
import SarasLogo from "./SarasLogo";

describe("SARAS Code and Cap", () => {
  it.each(["image", "vector"] as const)("uses a square symbol in %s mode", mode => {
    const html = renderToStaticMarkup(<SarasLogo mode={mode} size={32} />);
    expect(html).toContain('src="/images/code-and-cap/saras-symbol-light.svg"');
    expect(html).toContain('width="32" height="32"');
    expect(html).toContain('alt="SARAS"');
  });

  it("keeps custom captions and selects light lettering on navy", () => {
    const html = renderToStaticMarkup(
      <SarasLogo theme="light" showWordmark subtitle="Exam room" />
    );
    expect(html).toContain('src="/images/code-and-cap/saras-wordmark-dark.svg"');
    expect(html).toContain('width="160" height="40"');
    expect(html).toContain(">Exam room<");
    expect(html).not.toContain(">SARAS<");
  });

  it.each(["full", "stacked"] as const)("avoids duplicating the title in %s artwork", variant => {
    const html = renderToStaticMarkup(<SarasLogo variant={variant} showWordmark />);
    expect(html).toContain(`src="/images/code-and-cap/saras-${variant}-light.svg"`);
    expect(html).not.toContain(SARAS_TITLE);
  });

  it("can be decorative beside an existing label", () => {
    expect(renderToStaticMarkup(<SarasLogo alt="" />)).toContain('alt=""');
  });

  it("keeps the school seal separate and the system title readable on auth pages", () => {
    const html = renderToStaticMarkup(
      <AuthLayout supportingLine="School policy" brandTitle="Recovery">
        <form />
      </AuthLayout>
    );
    expect(html).toContain(`src="${SMCC_LOGO}"`);
    expect(html).toContain("Saint Michael College of Caraga");
    expect(html).toMatch(/<h1[^>]*>.*saras-wordmark-dark\.svg.*alt="SARAS".*<\/h1>/);
    expect(html).toContain(`>${SARAS_TITLE}<`);
    expect(html).toContain(">Recovery<");
  });
});
