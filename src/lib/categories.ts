export const categories = [
  "Electronics",
  "Furniture",
  "Vehicles",
  "Home goods",
  "Clothing",
  "Sports & outdoors",
  "Hobbies",
  "Books",
  "Garden",
  "Other",
];
export const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/\s*&\s*/g, "-")
    .replace(/\s+/g, "-");
