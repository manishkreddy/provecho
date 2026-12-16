import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const FOOD_FORMS = ['cooked', 'raw', 'packaged'] as const;
/** How fresh donated fruit is. Required for the Fruits category, ignored for other food. */
export const FRESHNESS_LEVELS = ['fresh', 'ripe', 'very_ripe'] as const;
export const PACKING_STYLES = ['individually_packed', 'bulk_packed', 'loose'] as const;
export const DIET_TYPES = ['vegetarian', 'vegan', 'contains_egg', 'non_vegetarian'] as const;
/** Bump when the wording of the donor's food safety declaration changes. */
export const CURRENT_DECLARATION_VERSION = '2026-12';

export class CreateListingDto {
  @IsUUID()
  categoryId!: string;

  @IsString()
  @MaxLength(160)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1200)
  description?: string;

  @IsNumber()
  @Min(1)
  @Max(100000)
  totalQuantity!: number;

  @IsIn(['portions', 'kg', 'liters', 'boxes', 'packets'])
  quantityUnit!: 'portions' | 'kg' | 'liters' | 'boxes' | 'packets';

  @IsDateString()
  preparedAt!: string;

  @IsDateString()
  safeUntil!: string;

  @IsString()
  @MaxLength(80)
  city!: string;

  @IsString()
  @MaxLength(120)
  approximateArea!: string;

  @IsString()
  @MaxLength(500)
  exactPickupAddress!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  pickupInstructions?: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  // Photo links must be ordinary https URLs (no javascript:, data: or http: links).
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUrl({ protocols: ['https'], require_protocol: true }, { each: true })
  @MaxLength(1000, { each: true })
  imageUrls?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  dietaryTags?: string[];

  @IsIn(['hot_held', 'refrigerated', 'frozen', 'room_temperature'])
  storageMethod!: 'hot_held' | 'refrigerated' | 'frozen' | 'room_temperature';

  @IsOptional()
  @IsNumber()
  @Min(-50)
  @Max(150)
  temperatureCelsius?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  allergens?: string[];

  @IsString()
  @MaxLength(200)
  packagingCondition!: string;

  @IsBoolean()
  donorSafetyConfirmed!: boolean;

  @IsOptional()
  @IsBoolean()
  isDraft?: boolean;

  /** Put this listing in the same preparation batch as one of the donor's earlier listings. */
  @IsOptional()
  @IsUUID()
  sameBatchAsListingId?: string;

  /** Cooked, raw or packaged. Required to publish. */
  @IsOptional()
  @IsIn(FOOD_FORMS)
  foodForm?: (typeof FOOD_FORMS)[number];

  @IsOptional()
  @IsIn(FRESHNESS_LEVELS)
  freshness?: (typeof FRESHNESS_LEVELS)[number];

  @IsOptional()
  @IsIn(PACKING_STYLES)
  packingStyle?: (typeof PACKING_STYLES)[number];

  /** Vegetarian, vegan, contains egg or non-vegetarian. Required to publish. */
  @IsOptional()
  @IsIn(DIET_TYPES)
  dietType?: (typeof DIET_TYPES)[number];

  /** Rough number of people it can feed, when the unit isn't portions. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100000)
  servingsEstimate?: number;

  @IsOptional()
  @IsDateString()
  pickupWindowStart?: string;

  @IsOptional()
  @IsDateString()
  pickupWindowEnd?: string;

  /** Which wording of the food safety declaration the donor ticked. */
  @IsOptional()
  @IsString()
  @MaxLength(20)
  declarationVersion?: string;
}

/**
 * What a donor can change after publishing. Safety facts can only be made stricter:
 * the safe-to-eat time can move earlier (never later) and allergens can be added (never removed).
 */
export class UpdateListingDto {
  @IsOptional() @IsString() @MaxLength(160) title?: string;
  @IsOptional() @IsString() @MaxLength(1200) description?: string;
  @IsOptional() @IsString() @MaxLength(1000) pickupInstructions?: string;
  @IsOptional() @IsDateString() pickupWindowStart?: string;
  @IsOptional() @IsDateString() pickupWindowEnd?: string;
  @IsOptional() @IsDateString() safeUntil?: string;
  @IsOptional() @IsIn(PACKING_STYLES) packingStyle?: (typeof PACKING_STYLES)[number];
  @IsOptional() @IsInt() @Min(1) @Max(100000) servingsEstimate?: number;
  @IsOptional() @IsString() @MaxLength(200) packagingCondition?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(40, { each: true })
  allergens?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsUrl({ protocols: ['https'], require_protocol: true }, { each: true })
  @MaxLength(1000, { each: true })
  imageUrls?: string[];
}
