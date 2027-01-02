import { describe, expect, it } from "vitest"
import { verifyUrl } from "@/lib/exam-rules"
import { tenantBySlug } from "@/lib/institutes"
import {
  rootHostFor,
  DEFAULT_TENANT,
  resolveTenantSlug,
  rootDomainsFor,
  tenantRewrite,
  portalPath,
  toClientTenant,
  verifyBaseFor,
} from "@/lib/tenancy"

describe("resolveTenantSlug", () => {
  it("maps the bare dev host to the default institute", () => {
    expect(resolveTenantSlug("localhost:3000")).toBe(DEFAULT_TENANT)
  })

  it("reads the sub-domain as the institute", () => {
    expect(resolveTenantSlug("greenvalley.localhost:3000")).toBe("greenvalley")
  })

  it("treats www on the product domain as the default institute", () => {
    expect(resolveTenantSlug("www.campus.studyblueocean.com")).toBe(
      DEFAULT_TENANT,
    )
  })

  it("rejects hosts outside the product domains", () => {
    expect(resolveTenantSlug("evil.com")).toBeNull()
  })

  it("falls back to the default institute when there is no host", () => {
    expect(resolveTenantSlug(null)).toBe(DEFAULT_TENANT)
  })
})

describe("rootDomainsFor", () => {
  it("adds the live address host to the product domains", () => {
    expect(rootDomainsFor("https://erp-blue-ocean.vercel.app")).toEqual([
      "localhost",
      "campus.studyblueocean.com",
      "erp-blue-ocean.vercel.app",
    ])
  })

  it("does not repeat a product domain", () => {
    expect(rootDomainsFor("https://campus.studyblueocean.com")).toEqual([
      "localhost",
      "campus.studyblueocean.com",
    ])
  })

  it("keeps the product domains when the address is missing or invalid", () => {
    expect(rootDomainsFor(undefined)).toEqual([
      "localhost",
      "campus.studyblueocean.com",
    ])
    expect(rootDomainsFor("not a url")).toEqual([
      "localhost",
      "campus.studyblueocean.com",
    ])
  })
})

describe("tenantRewrite", () => {
  it("prefixes portal paths with the institute", () => {
    expect(tenantRewrite("/admin/students", "greenvalley.localhost:3000")).toBe(
      "/greenvalley/admin/students",
    )
  })

  it("leaves the platform console alone", () => {
    expect(tenantRewrite("/platform", "localhost:3000")).toBeNull()
  })

  it("leaves Next.js assets alone", () => {
    expect(tenantRewrite("/_next/static/x.js", "localhost:3000")).toBeNull()
  })

  it("leaves static files alone", () => {
    expect(tenantRewrite("/logo.png", "localhost:3000")).toBeNull()
  })

  it("leaves API routes alone", () => {
    expect(tenantRewrite("/api/health", "localhost:3000")).toBeNull()
  })

  it("sends unknown hosts to a path that ends in 404", () => {
    expect(tenantRewrite("/admin", "evil.com")).toBe("/unknown-institute/admin")
  })
})

describe("toClientTenant", () => {
  it("carries Blue Ocean's branding unchanged", () => {
    const t = toClientTenant(tenantBySlug("blue-ocean")!)
    expect(t.branding.wordmark).toBe("BLUE OCEAN")
    expect(t.terms.trainer).toBe("Trainer")
    expect(t.aiCredits).toBe(50_000)
  })

  it("uses school words for a school", () => {
    const school = { ...tenantBySlug("blue-ocean")!, type: "school" as const }
    expect(toClientTenant(school).terms.trainer).toBe("Teacher")
  })

  it("never lists a module whose dependency is off", () => {
    const t = toClientTenant({
      ...tenantBySlug("blue-ocean")!,
      modules: ["core", "fee-challans"],
    })
    expect(t.modules).not.toContain("fee-challans")
  })
})

describe("verifyUrl", () => {
  it("builds the QR link on the institute's portal", () => {
    expect(verifyUrl("https://campus.studyblueocean.com", "BOIQ-1")).toBe(
      "https://campus.studyblueocean.com/verify/BOIQ-1",
    )
  })
})

describe("portalPath", () => {
  it("drops the institute segment added by the rewrite", () => {
    expect(portalPath("/blue-ocean/admin/finance/invoices")).toBe(
      "/admin/finance/invoices",
    )
  })

  it("leaves a visible portal path alone", () => {
    expect(portalPath("/admin/students")).toBe("/admin/students")
  })

  it("leaves non-portal paths alone", () => {
    expect(portalPath("/login")).toBe("/login")
  })
})

describe("rootHostFor", () => {
  it("drops the institute sub-domain and keeps the port", () => {
    expect(rootHostFor("greenvalley.localhost:3000")).toBe("localhost:3000")
    expect(rootHostFor("apex.campus.studyblueocean.com")).toBe(
      "campus.studyblueocean.com",
    )
  })

  it("leaves the root host alone", () => {
    expect(rootHostFor("localhost:3000")).toBe("localhost:3000")
  })
})

describe("verifyBaseFor", () => {
  const t = tenantBySlug(DEFAULT_TENANT)!

  it("uses the live address when the institute is served there", () => {
    expect(verifyBaseFor(t, "https://campus.studyblueocean.com/x")).toBe(
      "https://campus.studyblueocean.com",
    )
    expect(verifyBaseFor(t, "http://localhost:3000")).toBe(
      "http://localhost:3000",
    )
  })

  it("falls back to the settings", () => {
    expect(verifyBaseFor(t, "")).toBe(t.settings.portalUrl)
    expect(
      verifyBaseFor({ ...t, slug: "other" }, "http://localhost:3000"),
    ).toBe(t.settings.portalUrl)
  })
})
