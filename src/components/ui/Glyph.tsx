import {
  BadgeCheck, BookImage, BookOpen, BrickWall, Cake, CalendarDays, Car, Coffee, CreditCard, CupSoda, DoorOpen,
  FileText, Flag, FolderOpen, Frame, Gem, Gift, Handbag, HardHat, Heart, IdCard, KeyRound, LayoutGrid, Lightbulb,
  Luggage, Mail, Medal, Megaphone, Milk, Mouse, Newspaper, NotebookPen, Package, Palette, PartyPopper, PenLine, Plane,
  Printer, ReceiptText, RectangleVertical, Ribbon, ScrollText, Search, Shirt, ShoppingBag, ShoppingCart, Signpost,
  SlidersHorizontal, Sparkles, Sticker, Tag, Tent, Ticket, Trophy, Truck, UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

/**
 * Icons are stored as short strings on categories, promotions and "How it works" steps. Older
 * data uses emoji; newer data can use an icon name ("truck"). Either way we render a crisp
 * line icon, so no emoji ever reaches the page.
 */
const BY_KEY: Record<string, LucideIcon> = {
  // emoji (variation selectors are stripped before lookup)
  "🗂": FolderOpen, "💳": CreditCard, "📄": FileText, "📓": NotebookPen, "📜": ScrollText, "✉": Mail, "🪪": IdCard,
  "📅": CalendarDays, "📔": BookOpen, "🖊": PenLine, "🏷": Tag, "🍽": UtensilsCrossed, "🌟": Sticker, "⛺": Tent,
  "🚪": DoorOpen, "💌": Heart, "☕": Coffee, "🧾": ReceiptText, "👕": Shirt, "🧢": Shirt, "🦺": HardHat, "📦": Package,
  "🛍": ShoppingBag, "🎀": Ribbon, "👜": Handbag, "🎁": Gift, "🥤": CupSoda, "🍶": Milk, "🔑": KeyRound, "🖱": Mouse,
  "🧳": Luggage, "🖼": Frame, "📚": BookImage, "💍": Gem, "🎂": Cake, "✈": Plane, "📣": Megaphone, "🎌": Flag,
  "📰": Newspaper, "🗞": RectangleVertical, "🚗": Car, "🧽": LayoutGrid, "🪧": Signpost, "🧱": BrickWall,
  "💡": Lightbulb, "🎟": Ticket, "🎫": Ticket, "🏆": Trophy, "🏅": Medal, "🛒": ShoppingCart, "⚙": SlidersHorizontal,
  "🎨": Palette, "🚚": Truck, "🎉": PartyPopper, "✅": BadgeCheck, "🖨": Printer, "🔍": Search, "✨": Sparkles,
  // names, for new content typed in the admin
  folder: FolderOpen, card: CreditCard, "credit-card": CreditCard, file: FileText, notebook: NotebookPen,
  certificate: ScrollText, mail: Mail, envelope: Mail, id: IdCard, calendar: CalendarDays, book: BookOpen, pen: PenLine,
  tag: Tag, menu: UtensilsCrossed, sticker: Sticker, tent: Tent, door: DoorOpen, heart: Heart, mug: Coffee,
  coffee: Coffee, receipt: ReceiptText, shirt: Shirt, "t-shirt": Shirt, cap: Shirt, safety: HardHat, box: Package,
  package: Package, bag: ShoppingBag, ribbon: Ribbon, handbag: Handbag, gift: Gift, cup: CupSoda, bottle: Milk,
  key: KeyRound, mouse: Mouse, luggage: Luggage, frame: Frame, album: BookImage, gem: Gem, ring: Gem, cake: Cake,
  plane: Plane, megaphone: Megaphone, flag: Flag, banner: Flag, newspaper: Newspaper, brochure: Newspaper,
  rollup: RectangleVertical, car: Car, mat: LayoutGrid, sign: Signpost, signpost: Signpost, wall: BrickWall,
  light: Lightbulb, lightbulb: Lightbulb, ticket: Ticket, coupon: Ticket, trophy: Trophy, medal: Medal,
  cart: ShoppingCart, settings: SlidersHorizontal, customise: SlidersHorizontal, palette: Palette, design: Palette,
  truck: Truck, delivery: Truck, party: PartyPopper, check: BadgeCheck, printer: Printer, search: Search, sparkles: Sparkles,
};

export function glyphFor(value?: string | null): LucideIcon {
  const key = (value ?? "").replace(/[️‍]/g, "").trim();
  return BY_KEY[key] ?? BY_KEY[key.toLowerCase()] ?? Printer;
}

export function Glyph({ value, className = "h-5 w-5", strokeWidth = 1.75 }: { value?: string | null; className?: string; strokeWidth?: number }) {
  const Icon = glyphFor(value);
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden />;
}

/** Removes emoji from free text such as the announcement bar. */
export function stripEmoji(text: string): string {
  return text.replace(/[\p{Extended_Pictographic}️‍]/gu, "").replace(/\s{2,}/g, " ").trim();
}
