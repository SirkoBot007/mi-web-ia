/** Shared constants for the Feed Connector feature. */

export const METHODS = [
  { id: "webhook", label: "Webhook", desc: "Receive live data via HTTP POST from any source" },
  { id: "upload", label: "Manual Upload", desc: "Upload JSON or CSV files on demand" },
  { id: "api_pull", label: "API Pull", desc: "Periodically fetch data from an external REST API" },
] as const;

export const PRESETS = [
  { id: "reso", label: "RESO Standard (US)" },
  { id: "rightmove", label: "Rightmove (UK)" },
  { id: "bayut", label: "Bayut (UAE)" },
  { id: "propertyguru", label: "PropertyGuru (SEA)" },
  { id: "generic", label: "Generic JSON" },
] as const;

export const TRANSFORMS = [
  { id: "direct", label: "Direct" },
  { id: "value_map", label: "Value Map" },
  { id: "unit_convert", label: "Unit Convert" },
  { id: "array_extract", label: "Array Extract" },
  { id: "default", label: "Default" },
] as const;

export const UNIT_TYPES = [
  { id: "sqm_to_sqft", label: "sqm → sqft" },
  { id: "cents_to_dollars", label: "cents → dollars" },
  { id: "feet_to_sqm", label: "feet → sqm" },
] as const;

export const STD_CRM_FIELDS = [
  { id: "external_id", label: "External ID (dedup key)" },
  { id: "title", label: "Title" },
  { id: "type", label: "Type" },
  { id: "status", label: "Status" },
  { id: "price", label: "Price" },
  { id: "address", label: "Address" },
  { id: "city", label: "City" },
  { id: "bedrooms", label: "Bedrooms" },
  { id: "bathrooms", label: "Bathrooms" },
  { id: "area_sqft", label: "Area (sqft)" },
  { id: "description", label: "Description" },
] as const;

export const DEFAULT_MAPPING = { source_field: "", crm_field: "", transform: "direct", transform_config: {} };

export const SAMPLE_JSON = `{
  "id": "PROP-001",
  "title": "Modern 2BR Apartment",
  "price": 350000,
  "type": "apartment",
  "address": "123 Main St",
  "city": "Dubai",
  "bedrooms": 2,
  "bathrooms": 1,
  "area_sqft": 900,
  "description": "A beautiful modern apartment."
}`;
