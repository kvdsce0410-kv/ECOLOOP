import { createContext, useCallback, useContext } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import i18n, { SUPPORTED_LANGUAGES } from '../i18n';
import { formatCo2, formatWeight } from '../utils/formatters';

export { SUPPORTED_LANGUAGES };

const SUPPORTED_CODES = new Set(SUPPORTED_LANGUAGES.map((item) => item.code));
const LanguageContext = createContext(null);

const VOUCHER_KEY_BY_TITLE = {
  'GreenGrocer ₹150 Organic Credit': 'v1',
  'Metro EcoPass Commute Credit': 'v2',
  'RefillStation Zero-Waste Kit': 'v3',
  'RefillStation Zero-Waste Starter Kit': 'v3',
  'SolarCharge Power Bank Discount': 'v4',
};

function LanguageBridge({ children }) {
  const { t: i18nT, i18n: i18nInstance } = useTranslation();
  const lang = SUPPORTED_CODES.has(i18nInstance.language) ? i18nInstance.language : 'en';

  const setLang = useCallback(
    (nextLang) => {
      if (SUPPORTED_CODES.has(nextLang)) {
        i18nInstance.changeLanguage(nextLang);
      }
    },
    [i18nInstance]
  );

  const t = useCallback((key, vars = {}) => i18nT(key, vars), [i18nT]);

  const translateCategory = useCallback(
    (name) => {
      if (!name) return '';
      const translated = i18nT(`categories.${name}.name`);
      return translated === `categories.${name}.name` ? name : translated;
    },
    [i18nT]
  );

  const translateStatus = useCallback(
    (status) => {
      if (!status) return '';
      const translated = i18nT(`statuses.${status}`);
      return translated === `statuses.${status}` ? status : translated;
    },
    [i18nT]
  );

  const translateRole = useCallback(
    (role) => {
      if (!role) return '';
      const translated = i18nT(`roles.${role}`);
      return translated === `roles.${role}` ? role : translated;
    },
    [i18nT]
  );

  const translateAvailability = useCallback(
    (avail) => {
      if (!avail) return '';
      const translated = i18nT(`availability.${avail}`);
      return translated === `availability.${avail}` ? avail : translated;
    },
    [i18nT]
  );

  const localizeVoucher = useCallback(
    (voucher) => {
      if (!voucher) return voucher;
      if (lang === 'en') return voucher;
      const key = VOUCHER_KEY_BY_TITLE[voucher.title] || (['v1', 'v2', 'v3', 'v4'].includes(voucher._id?.replace('-', '')) ? voucher._id.replace('-', '') : null);
      if (!key) return voucher;
      return {
        ...voucher,
        title: i18nT(`dynamic.vouchers.${key}.title`, { defaultValue: voucher.title }),
        partner: i18nT(`dynamic.vouchers.${key}.partner`, { defaultValue: voucher.partner }),
        description: i18nT(`dynamic.vouchers.${key}.description`, {
          defaultValue: voucher.description,
        }),
        discountLabel: i18nT(`dynamic.vouchers.${key}.discountLabel`, {
          defaultValue: voucher.discountLabel,
        }),
      };
    },
    [i18nT, lang]
  );

  const localizeTransactionDescription = useCallback(
    (desc = '') => {
      if (!desc || lang === 'en') return desc;

      const earnMatch = desc.match(/^Verified\s+([\d.]+)\s+kg\s+([^(]+?)\s+\(([^)]+)\)$/i);
      if (earnMatch) {
        const [, weightVal, rawCategory, code] = earnMatch;
        return i18nT('dynamic.tx.earned', {
          weight: formatWeight(Number(weightVal)),
          category: translateCategory(rawCategory.trim()),
          code,
        });
      }

      const redeemMatch = desc.match(/^Redeemed\s+(.+?)(?:\s+\(([^)]+)\))?$/i);
      if (redeemMatch) {
        const rawTitle = redeemMatch[1].trim();
        const partner = redeemMatch[2]?.trim();
        const voucherKey = VOUCHER_KEY_BY_TITLE[rawTitle];
        const localizedTitle = voucherKey
          ? i18nT(`dynamic.vouchers.${voucherKey}.title`, { defaultValue: rawTitle })
          : rawTitle;
        const localizedPartner =
          voucherKey && partner
            ? i18nT(`dynamic.vouchers.${voucherKey}.partner`, { defaultValue: partner })
            : partner;
        return i18nT('dynamic.tx.redeemed', {
          title: localizedPartner ? `${localizedTitle} (${localizedPartner})` : localizedTitle,
        });
      }

      const directVoucherKey = VOUCHER_KEY_BY_TITLE[desc.trim()];
      if (directVoucherKey) {
        return i18nT('dynamic.tx.redeemed', {
          title: i18nT(`dynamic.vouchers.${directVoucherKey}.title`, { defaultValue: desc }),
        });
      }

      return desc;
    },
    [i18nT, lang, translateCategory]
  );

  const localizeNotification = useCallback(
    (notif) => {
      if (!notif || lang === 'en') return notif;
      const { title = '', message = '' } = notif;
      let nextTitle = title;
      let nextMessage = message;

      const mapTitleAndMsg = () => {
        let m;
        if (title === 'Pickup Assigned (DEMO)') {
          nextTitle = i18nT('dynamic.notif.pickupAssignedDemoTitle');
          m = message.match(/^Agent\s+(.+?)\s+has been assigned to your\s+(.+?)\s+pickup\s+([A-Z0-9-]+)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.pickupAssignedDemoMsg', {
              agent: m[1],
              category: translateCategory(m[2]),
              code: m[3],
            });
          }
        } else if (title === 'Eco-Points Credited (DEMO)') {
          nextTitle = i18nT('dynamic.notif.pointsCreditedDemoTitle');
          m = message.match(/^\+?(\d+)\s+Eco-Points earned for\s+([\d.]+)\s+kg\s+(.+?)\s+verified in\s+([A-Z0-9-]+)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.pointsCreditedDemoMsg', {
              points: m[1],
              weight: formatWeight(Number(m[2])),
              category: translateCategory(m[3]),
              code: m[4],
            });
          }
        } else if (title === 'Welcome to EcoLoop') {
          nextTitle = i18nT('dynamic.notif.welcomeTitle');
          m = message.match(/^Your initial\s+(.+?)\s+pickup\s+([A-Z0-9-]+)\s+has been (?:recycled|processed) and\s+\+?(\d+)\s+Eco-Points credited\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.welcomeMsg', {
              category: translateCategory(m[1]),
              code: m[2],
              points: m[3],
            });
          }
        } else if (title === 'Pickup Request Submitted') {
          nextTitle = i18nT('dynamic.notif.submittedTitle');
          m = message.match(/^Your pickup request\s+([A-Z0-9-]+)\s+\(([^,]+),\s*([^)]+)\)\s+has been submitted/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.submittedMsg', {
              code: m[1],
              category: translateCategory(m[2].trim()),
              slot: m[3].trim(),
            });
          }
        } else if (title === 'New Pickup Request') {
          nextTitle = i18nT('dynamic.notif.newRequestTitle');
          m = message.match(/^(.+?)\s+submitted\s+([A-Z0-9-]+)\s+\(([^,]+),\s*([^)]+)\)\s+at\s+(.+?)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.newRequestMsg', {
              citizen: m[1],
              code: m[2],
              category: translateCategory(m[3].trim()),
              slot: m[4].trim(),
              address: m[5],
            });
          }
        } else if (title === 'Collection Agent Assigned') {
          nextTitle = i18nT('dynamic.notif.agentAssignedCitizenTitle');
          m = message.match(/^Agent\s+(.+?)\s+has been assigned to your pickup\s+([A-Z0-9-]+)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.agentAssignedCitizenMsg', {
              agent: m[1],
              code: m[2],
            });
          }
        } else if (title === 'New Pickup Assigned') {
          nextTitle = i18nT('dynamic.notif.agentAssignedAgentTitle');
          m = message.match(/^Pickup\s+([A-Z0-9-]+)\s+\(([^,]+),\s*(.+?)\)\s+assigned to you for\s+(.+?)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.agentAssignedAgentMsg', {
              code: m[1],
              category: translateCategory(m[2].trim()),
              address: m[3].trim(),
              slot: m[4].trim(),
            });
          }
        } else if (title === 'Pickup Reassigned') {
          nextTitle = i18nT('dynamic.notif.reassignedTitle');
          m = message.match(/^Pickup\s+([A-Z0-9-]+)\s+has been reassigned/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.reassignedMsg', { code: m[1] });
          }
        } else if (title === 'Pickup Collected & Verified') {
          nextTitle = i18nT('dynamic.notif.collectedCitizenTitle');
          m = message.match(/^Pickup\s+([A-Z0-9-]+)\s+verified\s+\(([^)]+)\)\.\s*(\d+)\s+Eco-Points credited\.\s*Receipt\s+([A-Z0-9-]+)\s+issued\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.collectedCitizenMsg', {
              code: m[1],
              category: translateCategory(m[2].trim()),
              points: m[3],
              receipt: m[4],
            });
          }
        } else if (title === 'Collection Verified — Ready for MRF Intake') {
          nextTitle = i18nT('dynamic.notif.collectedAdminTitle');
          m = message.match(/^Agent\s+(.+?)\s+verified\s+([A-Z0-9-]+)\s+\(([^,]+),\s*([\d.]+)\s*kg\)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.collectedAdminMsg', {
              agent: m[1],
              code: m[2],
              category: translateCategory(m[3].trim()),
              weight: formatWeight(Number(m[4])),
            });
          }
        } else if (title === 'Waste Collected — Pending Admin Verification') {
          nextTitle = i18nT('dynamic.notif.collectedPendingCitizenTitle');
          m = message.match(
            /^Pickup\s+([A-Z0-9-]+)\s+collected\s+\(([^,]+),\s*([\d.]+)\s*kg\)\.\s*Receipt\s+([A-Z0-9-]+)\s+issued;\s*(\d+)\s+Eco-Points queued for admin verification\.?$/i
          );
          if (m) {
            nextMessage = i18nT('dynamic.notif.collectedPendingCitizenMsg', {
              code: m[1],
              category: translateCategory(m[2].trim()),
              weight: formatWeight(Number(m[3])),
              receipt: m[4],
              points: m[5],
            });
          }
        } else if (title === 'Collection Ready for Verification & Eco-Points Approval') {
          nextTitle = i18nT('dynamic.notif.collectedPendingAdminTitle');
          m = message.match(
            /^Agent\s+(.+?)\s+collected\s+([A-Z0-9-]+)\s+\(([^,]+),\s*([\d.]+)\s*kg,\s*\+?(\d+)\s+pts pending\)\.?$/i
          );
          if (m) {
            nextMessage = i18nT('dynamic.notif.collectedPendingAdminMsg', {
              agent: m[1],
              code: m[2],
              category: translateCategory(m[3].trim()),
              weight: formatWeight(Number(m[4])),
              points: m[5],
            });
          }
        } else if (title === 'Agent Accepted Pickup') {
          nextTitle = i18nT('dynamic.notif.agentAcceptedCitizenTitle');
          m = message.match(
            /^Agent\s+(.+?)\s+has accepted your pickup\s+([A-Z0-9-]+)\s+and will begin transit shortly\.?$/i
          );
          if (m) {
            nextMessage = i18nT('dynamic.notif.agentAcceptedCitizenMsg', {
              agent: m[1],
              code: m[2],
            });
          }
        } else if (title === 'Agent Accepted Assignment') {
          nextTitle = i18nT('dynamic.notif.agentAcceptedAdminTitle');
          m = message.match(/^Agent\s+(.+?)\s+accepted pickup\s+([A-Z0-9-]+)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.agentAcceptedAdminMsg', {
              agent: m[1],
              code: m[2],
            });
          }
        } else if (title === 'Agent On the Way') {
          nextTitle = i18nT('dynamic.notif.agentOnTheWayTitle');
          m = message.match(/^Agent\s+(.+?)\s+is on the way to collect your pickup\s+([A-Z0-9-]+)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.agentOnTheWayMsg', {
              agent: m[1],
              code: m[2],
            });
          }
        } else if (title === 'Agent En Route') {
          nextTitle = i18nT('dynamic.notif.agentEnRouteAdminTitle');
          m = message.match(/^Agent\s+(.+?)\s+is on the way for pickup\s+([A-Z0-9-]+)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.agentEnRouteAdminMsg', {
              agent: m[1],
              code: m[2],
            });
          }
        } else if (title === 'Pickup Completed') {
          nextTitle = i18nT('dynamic.notif.pickupCompletedCitizenTitle');
          m = message.match(
            /^Agent\s+(.+?)\s+marked pickup\s+([A-Z0-9-]+)\s+as completed\.\s*Pending Admin final verification\.?$/i
          );
          if (m) {
            nextMessage = i18nT('dynamic.notif.pickupCompletedByAgentMsg', {
              agent: m[1],
              code: m[2],
            });
          } else {
            m = message.match(
              /^Pickup\s+([A-Z0-9-]+)\s+has been marked completed and is awaiting Admin verification\.?$/i
            );
            if (m) {
              nextMessage = i18nT('dynamic.notif.pickupCompletedCitizenMsg', { code: m[1] });
            }
          }
        } else if (title === 'Pickup Marked Completed by Agent') {
          nextTitle = i18nT('dynamic.notif.pickupCompletedAdminTitle');
          m = message.match(
            /^Agent\s+(.+?)\s+(?:completed pickup|marked)\s+([A-Z0-9-]+)(?:\s+as Completed)?;\s*ready for Admin verification\.?$/i
          );
          if (m) {
            nextMessage = i18nT('dynamic.notif.pickupCompletedAdminMsg', {
              agent: m[1],
              code: m[2],
            });
          }
        } else if (title === 'Pickup Completion Verified') {
          nextTitle = i18nT('dynamic.notif.completionVerifiedCitizenTitle');
          m = message.match(/^Your pickup\s+([A-Z0-9-]+)\s+has been verified complete by EcoLoop operations\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.completionVerifiedCitizenMsg', { code: m[1] });
          }
        } else if (title === 'Pickup Completion Verified by Admin') {
          nextTitle = i18nT('dynamic.notif.completionVerifiedAgentTitle');
          m = message.match(/^Admin verified completion for pickup\s+([A-Z0-9-]+)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.completionVerifiedAgentMsg', { code: m[1] });
          }
        } else if (title === 'Reward Transaction Rejected') {
          nextTitle = i18nT('dynamic.notif.rewardRejectedTitle');
          m = message.match(/^Your pending reward\s+\((\d+)\s+Eco-Points\)\s+was rejected:\s*(.+)$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.rewardRejectedMsg', {
              points: m[1],
              reason: m[2],
            });
          }
        } else if (title === 'Waste Disposal Completed' || title === 'Waste Recycled Successfully') {
          nextTitle = i18nT('dynamic.notif.recycledCitizenTitle');
          m = message.match(/^Your pickup\s+([A-Z0-9-]+)\s+has completed processing at\s+(.+?)\s+\(([A-Z0-9-]+)\)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.recycledCitizenMsg', {
              code: m[1],
              facility: m[2],
              intake: m[3],
            });
          }
        } else if (title === 'Pickup Processing Completed') {
          nextTitle = i18nT('dynamic.notif.recycledAgentTitle');
          m = message.match(/^Your collected pickup\s+([A-Z0-9-]+)\s+passed MRF intake\s+\(([A-Z0-9-]+)\)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.recycledAgentMsg', {
              code: m[1],
              intake: m[2],
            });
          }
        } else if (title === 'Pickup Request Accepted') {
          nextTitle = i18nT('dynamic.notif.acceptedTitle');
          m = message.match(/^Your pickup request\s+([A-Z0-9-]+)\s+has been accepted/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.acceptedMsg', { code: m[1] });
          }
        } else if (title === 'Pickup Cancelled / Rejected') {
          nextTitle = i18nT('dynamic.notif.cancelledTitle');
          m = message.match(/^Pickup\s+([A-Z0-9-]+)\s+was cancelled\/rejected\s+\((.+)\)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.cancelledMsg', { code: m[1], reason: m[2] });
          }
        } else if (title === 'Pickup Flagged / Rejected by Agent') {
          nextTitle = i18nT('dynamic.notif.flaggedByAgentTitle');
          m = message.match(/^Agent\s+(.+?)\s+marked\s+([A-Z0-9-]+)\s+as Rejected:\s*(.+)$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.flaggedByAgentMsg', {
              agent: m[1],
              code: m[2],
              reason: m[3],
            });
          }
        } else if (title === 'Pickup Request Rejected') {
          nextTitle = i18nT('dynamic.notif.rejectedTitle');
          m = message.match(/^Your pickup request\s+([A-Z0-9-]+)\s+could not be fulfilled:\s*(.+)$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.rejectedMsg', { code: m[1], reason: m[2] });
          }
        } else if (title === 'Eco-Points Credited') {
          nextTitle = i18nT('dynamic.notif.pointsCreditedTitle');
          m = message.match(/^You earned\s+\+?(\d+)\s+Eco-Points and saved\s+([\d.]+)\s+kg CO2e for pickup\s+([A-Z0-9-]+)\.?$/i);
          if (m) {
            nextMessage = i18nT('dynamic.notif.pointsCreditedMsg', {
              points: m[1],
              co2: formatCo2(Number(m[2])),
              code: m[3],
            });
          } else {
            m = message.match(/^Your Eco-Points reward\s+\(\+?(\d+)\s+pts\)\s+was approved and credited to your wallet\.?$/i);
            if (m) {
              nextMessage = i18nT('dynamic.notif.pointsCreditedGenericMsg', { points: m[1] });
            }
          }
        } else if (title === 'Voucher Redeemed') {
          nextTitle = i18nT('dynamic.notif.voucherRedeemedTitle');
          m = message.match(/^Voucher\s+"(.+?)"\s+redeemed!\s+Coupon code:\s+([A-Z0-9-]+)\.?$/i);
          if (m) {
            const voucherKey = VOUCHER_KEY_BY_TITLE[m[1]];
            const localizedTitle = voucherKey
              ? i18nT(`dynamic.vouchers.${voucherKey}.title`, { defaultValue: m[1] })
              : m[1];
            nextMessage = i18nT('dynamic.notif.voucherRedeemedMsg', {
              title: localizedTitle,
              coupon: m[2],
            });
          }
        }
      };

      mapTitleAndMsg();
      return { ...notif, title: nextTitle, message: nextMessage };
    },
    [i18nT, lang, translateCategory]
  );

  const localizeRemark = useCallback(
    (remarks = '') => {
      if (!remarks || lang === 'en') return remarks;
      const trimmed = remarks.trim();

      if (trimmed === 'Pickup scheduled by citizen') {
        return i18nT('dynamic.remarks.scheduledByCitizen');
      }
      if (trimmed === 'Pickup request submitted by citizen') {
        return i18nT('dynamic.remarks.submittedByCitizen');
      }
      if (trimmed === 'Accepted by Admin') {
        return i18nT('dynamic.remarks.acceptedByAdmin');
      }
      if (trimmed === 'Rejected by Admin') {
        return i18nT('dynamic.remarks.rejectedByAdmin');
      }
      if (trimmed === 'Rejected during review') {
        return i18nT('dynamic.remarks.rejectedDuringReview');
      }
      if (trimmed === 'Marked unable by agent') {
        return i18nT('dynamic.remarks.markedUnableByAgent');
      }
      if (trimmed === 'Verified and collected at doorstep' || trimmed === 'Verified at doorstep') {
        return i18nT('dynamic.remarks.verifiedAtDoorstep');
      }
      if (trimmed === 'Collected at doorstep') {
        return i18nT('dynamic.remarks.collectedAtDoorstep');
      }
      if (trimmed === 'Pickup completion verified by administrator') {
        return i18nT('dynamic.remarks.completionVerifiedByAdmin');
      }
      if (trimmed === 'Pickup marked completed by agent — awaiting Admin verification') {
        return i18nT('dynamic.remarks.markedCompletedByAgent');
      }

      let m = trimmed.match(/^Assigned to collection agent\s+(.+)$/i);
      if (m) {
        return i18nT('dynamic.remarks.assignedToAgent', { agent: m[1] });
      }
      m = trimmed.match(/^Assigned to\s+(.+)$/i);
      if (m) {
        return i18nT('dynamic.remarks.assignedTo', { agent: m[1] });
      }
      m = trimmed.match(/^Verified\s+([\d.]+)\s+kg of\s+([^.]+)\.\s*Receipt\s+([A-Z0-9-]+)\.?$/i);
      if (m) {
        return i18nT('dynamic.remarks.verifiedReceipt', {
          weight: formatWeight(Number(m[1])),
          category: translateCategory(m[2].trim()),
          receipt: m[3],
        });
      }
      m = trimmed.match(/^Verified\s+([\d.]+)\s+kg\s+([A-Za-z-]+)$/i);
      if (m) {
        return i18nT('dynamic.remarks.verifiedKgCat', {
          weight: formatWeight(Number(m[1])),
          category: translateCategory(m[2].trim()),
        });
      }
      m = trimmed.match(/^Intake\s+([A-Z0-9-]+)\s+confirmed at\s+(.+?)\s+\(Batch\s+([^)]+)\)$/i);
      if (m) {
        return i18nT('dynamic.remarks.intakeConfirmed', {
          intake: m[1],
          facility: m[2],
          batch: m[3],
        });
      }
      m = trimmed.match(/^Status updated to\s+([A-Za-z ]+)$/i);
      if (m) {
        return i18nT('dynamic.remarks.statusUpdated', {
          status: translateStatus(m[1].trim()),
        });
      }

      return remarks;
    },
    [i18nT, lang, translateCategory, translateStatus]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        t,
        languages: SUPPORTED_LANGUAGES,
        translateCategory,
        translateStatus,
        translateRole,
        translateAvailability,
        localizeVoucher,
        localizeTransactionDescription,
        localizeNotification,
        localizeRemark,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function LanguageProvider({ children }) {
  return (
    <I18nextProvider i18n={i18n}>
      <LanguageBridge>{children}</LanguageBridge>
    </I18nextProvider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }
  return ctx;
}
