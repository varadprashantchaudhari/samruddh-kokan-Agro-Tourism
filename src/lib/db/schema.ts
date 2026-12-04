export type Customer = {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  passwordHash: string;
  createdAt: Date;
};

export type Room = {
  id: number;
  nameEn: string;
  nameMr: string;
  descriptionEn: string;
  descriptionMr: string;
  amenitiesEn: string;
  amenitiesMr: string;
  pricePerNight: number; // rupees per room
  maxGuests: number; // base guests included per room
  maxExtraGuests?: number; // max additional guests allowed per room
  extraGuestPrice?: number; // rupees per extra guest per night
  quantity: number;
  active: boolean;
  sortOrder: number;
  createdAt: Date;
};

export type RoomPhoto = {
  id: number;
  roomId: number;
  url: string;
  createdAt: Date;
};

/**
 * status:
 *  new             – enquiry (event / day visit), owner follows up
 *  requested       – room booking without online payment, owner confirms
 *  pending_payment – room held until holdExpiresAt while guest pays
 *  confirmed       – paid (or confirmed by owner)
 *  cancelled / expired
 */
export type Booking = {
  id: number;
  kind: string; // "room" | "event" | "day_visit"
  customerId: number | null;
  roomId: number | null;
  eventId: number | null;
  name: string;
  phone: string;
  email: string | null;
  checkIn: string; // YYYY-MM-DD
  checkOut: string; // YYYY-MM-DD
  units: number;
  adults: number;
  children: number;
  amount: number; // paise
  status: string;
  source: string; // "online" | "admin" | "enquiry"
  holdExpiresAt: Date | null;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  paidAt: Date | null;
  message: string | null;
  createdAt: Date;
};

export type Event = {
  id: number;
  titleEn: string;
  titleMr: string;
  descriptionEn: string;
  descriptionMr: string;
  startDate: string; // YYYY-MM-DD
  endDate: string | null;
  price: string | null;
  imageUrl: string | null;
  published: boolean;
  createdAt: Date;
};

export type GalleryImage = {
  id: number;
  url: string;
  captionEn: string | null;
  captionMr: string | null;
  createdAt: Date;
};

export type Setting = {
  key: string;
  value: string;
};
