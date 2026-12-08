/** What photos cost, one setting for the whole site. */
export interface Prices {
  /** in Chilean pesos */
  price_per_photo: number
  /** how many photos a purchase needs for the discount */
  discount_from: number
  discount_percent: number
}

/** A purchase just opened: where it lives, and where its buyer pays. */
export interface OrderStarted {
  /** the purchase's own page: /orders/<token> */
  token: string
  /** Flow's page, where the buyer pays */
  pay_url: string
}

/** A purchase as its buyer sees it. */
export interface Order {
  status: 'pending' | 'paid' | 'rejected' | 'cancelled'
  /** what the photos were bought from */
  title: string
  /** in Chilean pesos */
  amount: number
  photo_count: number
  /** downloads the ZIP of the photos bought; null until paid and ready */
  download_url: string | null
}
