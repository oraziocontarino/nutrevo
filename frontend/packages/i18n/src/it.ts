/**
 * Every word the interface shows, in one place, for both applications.
 *
 * Neither the design system nor the hooks of business-logic hold a sentence: they
 * speak in stable keys (`labelKey`, `bandKey`, `messageKey`, `reasonKey`), and this
 * package is where a key becomes Italian. Screens read from here and pass strings
 * down as props.
 *
 * Each app spreads this tree and adds the handful of lines that are truly its own —
 * the skip link and the administration panel on the web, the tab bar and the «Altro»
 * page on the phone. Everything else is here, once.
 */
import { app, nav } from "./text/app.js";
import { search } from "./text/search.js";
import { lookup } from "./text/lookup.js";
import { scan } from "./text/scan.js";
import { product } from "./text/product.js";
import { admin, reviewEdit } from "./text/reviewEdit.js";
import {
  adminProduct,
  adminReports,
  productReport,
} from "./text/productReport.js";
import { adminProductCreate } from "./text/adminProductCreate.js";
import { adminUsage } from "./text/adminUsage.js";
import { method } from "./text/method.js";
import { alternatives, rankings } from "./text/discovery.js";
import { favorites, history, preferences } from "./text/me.js";
import { login } from "./text/login.js";
import {
  changePassword,
  forgotPassword,
  oauth,
  register,
  resetPassword,
} from "./text/auth.js";
import { pets } from "./text/pets.js";
import { filters } from "./text/filters.js";
import { auth, mine, profile } from "./text/account.js";

export const it = {
  app,
  nav,
  search,
  lookup,
  scan,
  product,
  reviewEdit,
  productReport,
  method,
  alternatives,
  rankings,
  history,
  favorites,
  preferences,
  pets,
  login,
  register,
  forgotPassword,
  resetPassword,
  changePassword,
  oauth,
  filters,
  admin,
  adminReports,
  adminProduct,
  adminProductCreate,
  adminUsage,
  auth,
  mine,
  profile,
} as const;
