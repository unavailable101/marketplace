export interface Listing {
  id: string;
  title: string;
  description: string;
  price: number;
  status?: "available" | "sold";
  category: string;
  seller_email: string;
  image_url: string;
  location: string;
  created_at: string;
  updated_at: string;
}
