export interface CampusPreset {
  id: string;
  name: string;
  shortName: string;
  code: string;
  alternateCodes?: string[];
  city: string;
  defaultVenue: string;
}

export const DEFAULT_INSTITUTION = {
  name: "Trisha Group of Institutions",
  portalTitle: "Trisha ExamFlow",
  portalSubtitle: "Trisha Group of Institutions — Examination Automation Portal",
  tagline: "Thirst For Knowledge • 25+ Years of Excellence in Education",
  address:
    "Trisha Vidya College of Commerce & Management, SVS Campus, Mattu Road, Katapadi, Udupi - 574 105",
  helplinePhones: "+91 97385 29738 | +91 97405 51602",
  defaultSupportEmail: "udupi98@siddhanthfoundation.com",
  defaultLogoUrl: "/images/trisha-logo.png",
  websiteUrl: "https://trishaedu.com/",
} as const;

export const DEFAULT_CAMPUS_PRESETS: CampusPreset[] = [
  {
    id: "katapadi-udupi",
    name: "Trisha Vidya PU & Degree College — Katapadi, Udupi",
    shortName: "Katapadi / Udupi",
    code: "KAT",
    alternateCodes: ["UDU"],
    city: "Katapadi, Udupi",
    defaultVenue:
      "Trisha Vidya College of Commerce & Management, SVS Campus, Mattu Road, Katapadi, Udupi - 574 105",
  },
  {
    id: "mangalore-degree",
    name: "Trisha College of Commerce & Management — Mangalore",
    shortName: "Mangalore Degree",
    code: "MNG",
    city: "Mangalore",
    defaultVenue:
      "Trisha College of Commerce & Management, Mangalore",
  },
  {
    id: "mangalore-pu",
    name: "Trisha PU College & Trisha Classes — Mangalore",
    shortName: "Mangalore PU & Classes",
    code: "MNG-PU",
    city: "Mangalore",
    defaultVenue:
      "Trisha PU College & Trisha Classes, Mangalore",
  },
  {
    id: "katapadi-classes",
    name: "Trisha Classes — Katapadi / Udupi",
    shortName: "Trisha Classes Udupi",
    code: "UDU-TC",
    city: "Katapadi, Udupi",
    defaultVenue:
      "Trisha Classes, Katapadi / Udupi Centre",
  },
  {
    id: "bengaluru-b2b",
    name: "B2B Partner / Bengaluru Centre",
    shortName: "Bengaluru Centre",
    code: "BLR",
    city: "Bengaluru",
    defaultVenue:
      "Trisha B2B Partner Examination Centre, Bengaluru",
  },
];

export const SHEET_TRACKING_HEADERS = [
  "Hall Ticket No",
  "Ack Email Status",
  "Ack WA Status",
  "Hall Ticket URL",
  "HT Email Status",
  "HT Student WA Status",
  "HT Parent WA Status",
  "Gate Attendance",
  "Check-in Time",
] as const;

export const NAV_ITEMS = [
  {
    label: "Dashboard",
    href: "/",
    icon: "LayoutDashboard",
    description: "Overview & active exams",
  },
  {
    label: "Exams",
    href: "/exams",
    icon: "FileSpreadsheet",
    description: "Create, sync & dispatch",
  },
  {
    label: "Email Accounts",
    href: "/email-accounts",
    icon: "Mail",
    description: "Per-exam SMTP profiles",
  },
  {
    label: "MSG91 & WhatsApp",
    href: "/whatsapp",
    icon: "MessageSquareText",
    description: "Utility templates & sender",
  },
  {
    label: "Gate Scanner",
    href: "/scanner",
    icon: "QrCode",
    description: "QR check-in at exam gate",
  },
  {
    label: "Institution Settings",
    href: "/settings",
    icon: "Settings",
    description: "Logo, campuses & defaults",
  },
  {
    label: "User Manual",
    href: "/manual",
    icon: "BookOpen",
    description: "Video walkthrough & guide",
  },
] as const;

export const SESSION_COOKIE_NAME = "trisha_examflow_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
