import { boolean, date, integer, jsonb, pgTable, smallint, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { BlockReason, BookingStatus, CarStatus, Fuel, Gearbox, ProtocolType } from "./cars.ts";
import type { FeedbackKind, FeedbackTopic } from "./feedback.ts";

// Zrcadlí migrations/*.sql – tabulky se zakládají migracemi, ne Drizzlem.

export const profiles = pgTable("profiles", {
  userId: text("user_id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull().default(""),
  verified: boolean("verified").notNull().default(false),
  isAdmin: boolean("is_admin").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const cars = pgTable("cars", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: text("owner_id").notNull(),
  make: text("make").notNull(),
  model: text("model").notNull(),
  year: integer("year").notNull(),
  fuel: text("fuel").$type<Fuel>().notNull(),
  gearbox: text("gearbox").$type<Gearbox>().notNull(),
  seats: integer("seats").notNull(),
  city: text("city").notNull(),
  district: text("district").notNull().default(""),
  priceDay: integer("price_day").notNull(),
  priceWeekend: integer("price_weekend"),
  deposit: integer("deposit").notNull().default(0),
  kmLimit: integer("km_limit").notNull().default(0),
  minDriverAge: integer("min_driver_age").notNull().default(18),
  noSmoking: boolean("no_smoking").notNull().default(true),
  noPets: boolean("no_pets").notNull().default(false),
  conditions: text("conditions").notNull().default(""),
  description: text("description").notNull().default(""),
  status: text("status").$type<CarStatus>().notNull().default("active"),
  plate: text("plate").notNull(),
  pickupPlace: text("pickup_place").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const carPhotos = pgTable("car_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  carId: uuid("car_id").notNull(),
  storageKey: text("storage_key").notNull(),
  position: integer("position").notNull().default(0),
});

export const carBlocks = pgTable("car_blocks", {
  id: uuid("id").primaryKey().defaultRandom(),
  carId: uuid("car_id").notNull(),
  dateFrom: date("date_from").notNull(),
  dateTo: date("date_to").notNull(),
  reason: text("reason").$type<BlockReason>().notNull().default("own"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const bookings = pgTable("bookings", {
  id: uuid("id").primaryKey().defaultRandom(),
  carId: uuid("car_id").notNull(),
  ownerId: text("owner_id").notNull(),
  renterId: text("renter_id").notNull(),
  dateFrom: date("date_from").notNull(),
  dateTo: date("date_to").notNull(),
  message: text("message").notNull().default(""),
  status: text("status").$type<BookingStatus>().notNull().default("requested"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const handoverProtocols = pgTable("handover_protocols", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id").notNull(),
  type: text("type").$type<ProtocolType>().notNull(),
  odometer: integer("odometer").notNull(),
  fuelLevel: integer("fuel_level").notNull(),
  photos: jsonb("photos").$type<string[]>().notNull().default([]),
  damageNote: text("damage_note").notNull().default(""),
  filledBy: text("filled_by").notNull(),
  confirmedBy: text("confirmed_by"),
  lockedAt: timestamp("locked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const feedback = pgTable("feedback", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").$type<FeedbackKind>().notNull(),
  topic: text("topic").$type<FeedbackTopic>(),
  bookingId: uuid("booking_id"),
  carId: uuid("car_id"),
  rating: smallint("rating"),
  options: jsonb("options").$type<string[]>().notNull().default([]),
  message: text("message"),
  author: text("author"),
  ref: text("ref"),
  userId: text("user_id"),
  userEmail: text("user_email"),
  role: text("role"),
  pageUrl: text("page_url"),
  appVersion: text("app_version"),
  userAgent: text("user_agent"),
  viewport: text("viewport"),
  lastError: text("last_error"),
  githubIssueUrl: text("github_issue_url"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reviews = pgTable("reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id").notNull(),
  authorId: text("author_id").notNull(),
  targetId: text("target_id").notNull(),
  carId: uuid("car_id"),
  stars: integer("stars").notNull(),
  comment: text("comment").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
