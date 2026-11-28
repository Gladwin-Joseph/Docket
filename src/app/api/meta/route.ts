import { handle } from "@/lib/server/http";
import { getSettings, listCases, nextSr } from "@/lib/server/cases";

/** Dropdown options plus names already used, for suggestions in the form. */
export async function GET() {
  return handle(async () => {
    const [settings, cases, sr] = await Promise.all([getSettings(), listCases(), nextSr()]);
    const distinct = (pick: (c: (typeof cases)[number]) => string | null) =>
      Array.from(new Set(cases.map(pick).filter((x): x is string => !!x && x.trim() !== ""))).sort((a, b) => a.localeCompare(b));
    return {
      settings,
      nextSr: sr,
      suggestions: {
        zsmName: distinct((c) => c.zsmName),
        rsmName: distinct((c) => c.rsmName),
        personHandlingCase: distinct((c) => c.personHandlingCase),
        consumerCourtNameArea: distinct((c) => c.consumerCourtNameArea),
        advocateName: distinct((c) => c.advocateName),
        product: distinct((c) => c.product),
        courierAgency: distinct((c) => c.courierAgency),
        caseStatus: distinct((c) => c.caseStatus),
        noticeType: distinct((c) => c.noticeType),
        noticeType2: distinct((c) => c.noticeType2),
        state: distinct((c) => c.state),
        hearingStatus: distinct((c) => c.hearingStatus),
        legalNoticeFinalStatus: distinct((c) => c.legalNoticeFinalStatus),
      },
    };
  });
}
