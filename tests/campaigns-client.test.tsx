// @vitest-environment jsdom

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CampaignsClient } from "@/components/campaigns/campaigns-client";

const MASKED_RECIPIENT = "qa*******@example.com";

const founders = [
  {
    id: "founder-1",
    name: "Rohit Agarwal",
    designation: "Co-Founder & CEO",
    startupName: "Portkey",
    industry: "AI & ML",
    overallScore: 88,
  },
];

type DeliveryResult = {
  deliveryMode: "SIMULATED_PREVIEW" | "RESEND_TEST";
  status: "PREVIEW_RECORDED" | "TEST_SENT";
  recipientMasked: string;
  notice: string;
};

function jsonResponse(body: unknown, ok = true) {
  return Promise.resolve({
    ok,
    json: async () => body,
  } as Response);
}

function installFetch(result: DeliveryResult) {
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("/api/emails/send-test")) {
      return jsonResponse({ result });
    }
    if (url.includes("/api/emails/drafts") && init?.method === "POST") {
      return jsonResponse({ draft: { id: "draft-1", status: "READY_FOR_REVIEW" } });
    }
    if (url.includes("/api/emails/drafts")) {
      return jsonResponse({ drafts: [] });
    }
    return jsonResponse({});
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function fillAndSend(buttonName: RegExp) {
  fireEvent.change(screen.getByLabelText("Subject Line"), {
    target: { value: "Intro regarding Portkey" },
  });
  fireEvent.change(screen.getByLabelText("Email Body"), {
    target: { value: "Hi Rohit, quick introduction." },
  });
  fireEvent.click(screen.getByRole("button", { name: buttonName }));
}

beforeEach(() => {
  vi.unstubAllGlobals();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Campaigns delivery interface", () => {
  it("records a simulated preview and shows PREVIEW RECORDED", async () => {
    const fetchMock = installFetch({
      deliveryMode: "SIMULATED_PREVIEW",
      status: "PREVIEW_RECORDED",
      recipientMasked: MASKED_RECIPIENT,
      notice: "Simulated preview recorded. No external email was transmitted.",
    });

    render(
      <CampaignsClient
        founders={founders}
        initialDrafts={[]}
        hasProfile
        testRecipientMasked={MASKED_RECIPIENT}
        testRecipientConfigured
        emailMode="SIMULATED_PREVIEW"
      />
    );

    expect(screen.queryByLabelText(/recipient email/i)).toBeNull();
    expect(screen.getByText(MASKED_RECIPIENT)).toBeInTheDocument();

    await fillAndSend(/Record Simulated Preview/i);

    const notice = await screen.findByText("PREVIEW RECORDED");
    expect(notice).toBeInTheDocument();
    expect(screen.queryByText("TEST EMAIL SENT")).toBeNull();
    expect(
      screen.getByText(/This was a simulated email preview\. No external email was transmitted/i)
    ).toBeInTheDocument();
    expect(notice.closest("div[class*='rounded-lg']")?.className).toContain(
      "dark:bg-blue-950/40"
    );
    expect(notice.closest("div[class*='rounded-lg']")?.className).toContain("bg-blue-50");

    const sendCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes("/api/emails/send-test")
    );
    expect(sendCall).toBeDefined();
    const requestBody = JSON.parse(String((sendCall![1] as RequestInit).body));
    expect(requestBody).toEqual({ draftId: "draft-1" });
    expect(JSON.stringify(requestBody)).not.toContain("@");
  });

  it("shows TEST EMAIL SENT only after a real Resend test", async () => {
    installFetch({
      deliveryMode: "RESEND_TEST",
      status: "TEST_SENT",
      recipientMasked: MASKED_RECIPIENT,
      notice: "Resend accepted the test email.",
    });

    render(
      <CampaignsClient
        founders={founders}
        initialDrafts={[]}
        hasProfile
        testRecipientMasked={MASKED_RECIPIENT}
        testRecipientConfigured
        emailMode="RESEND_TEST"
      />
    );

    await fillAndSend(/Send Test Email to My Address/i);

    const notice = await screen.findByText("TEST EMAIL SENT");
    expect(notice).toBeInTheDocument();
    expect(screen.queryByText("PREVIEW RECORDED")).toBeNull();
    expect(screen.getByText(/confirms provider acceptance, not guaranteed inbox delivery/i)).toBeInTheDocument();
    expect(notice.closest("div[class*='rounded-lg']")?.className).toContain(
      "dark:bg-emerald-950/40"
    );
  });

  it("disables delivery and explains configuration when no test recipient exists", () => {
    installFetch({
      deliveryMode: "SIMULATED_PREVIEW",
      status: "PREVIEW_RECORDED",
      recipientMasked: "",
      notice: "",
    });

    const { container } = render(
      <CampaignsClient
        founders={founders}
        initialDrafts={[]}
        hasProfile
        testRecipientMasked={null}
        testRecipientConfigured={false}
        emailMode="SIMULATED_PREVIEW"
      />
    );

    expect(
      screen.getByText(/No test recipient configured\. Set TEST_RECIPIENT_EMAIL/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Configure Test Recipient First/i })
    ).toBeDisabled();
    expect(container.textContent).not.toContain("qa.person@example.com");
  });

  it("shows real and simulated saved-draft badges with distinct labels", () => {
    render(
      <CampaignsClient
        founders={founders}
        initialDrafts={[
          {
            id: "draft-preview",
            subject: "Simulated draft",
            body: "Body",
            tone: "DIRECT",
            providerUsed: "template",
            modelUsed: null,
            status: "PREVIEW_RECORDED",
            evidenceUsed: [],
            updatedAt: "2026-12-07T12:00:00.000Z",
            founder: { id: "founder-1", name: "Rohit Agarwal", designation: "Co-Founder & CEO" },
            startup: { id: "startup-1", slug: "portkey", name: "Portkey" },
          },
          {
            id: "draft-sent",
            subject: "Real draft",
            body: "Body",
            tone: "DIRECT",
            providerUsed: "template",
            modelUsed: null,
            status: "TEST_SENT",
            evidenceUsed: [],
            updatedAt: "2026-12-07T12:00:00.000Z",
            founder: { id: "founder-1", name: "Rohit Agarwal", designation: "Co-Founder & CEO" },
            startup: { id: "startup-1", slug: "portkey", name: "Portkey" },
          },
        ]}
        hasProfile
        testRecipientMasked={MASKED_RECIPIENT}
        testRecipientConfigured
        emailMode="SIMULATED_PREVIEW"
      />
    );

    expect(screen.getAllByText("Preview Recorded").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Test Email Sent").length).toBeGreaterThan(0);
  });
});
