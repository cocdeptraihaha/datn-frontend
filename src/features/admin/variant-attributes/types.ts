export interface AttributeValue {
  id: number;
  attribute_id: number;
  value: string;
  label?: string;
  color_code?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Attribute {
  id: number;
  name: string;
  code: string;
  type: string;
  values: AttributeValue[];
  created_at?: string;
  updated_at?: string;
}
