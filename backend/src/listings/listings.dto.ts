import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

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
}
