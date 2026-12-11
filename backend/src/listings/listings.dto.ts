import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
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
  totalQuantity!: number;

  @IsIn(['portions', 'kg', 'liters', 'boxes', 'packets'])
  quantityUnit!: 'portions' | 'kg' | 'liters' | 'boxes' | 'packets';

  @IsDateString()
  preparedAt!: string;

  @IsDateString()
  safeUntil!: string;

  @IsString()
  city!: string;

  @IsString()
  approximateArea!: string;

  @IsString()
  exactPickupAddress!: string;

  @IsOptional()
  @IsString()
  pickupInstructions?: string;

  @IsNumber()
  latitude!: number;

  @IsNumber()
  longitude!: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  imageUrls?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  dietaryTags?: string[];

  @IsIn(['hot_held', 'refrigerated', 'frozen', 'room_temperature'])
  storageMethod!: 'hot_held' | 'refrigerated' | 'frozen' | 'room_temperature';

  @IsOptional()
  @IsNumber()
  temperatureCelsius?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allergens?: string[];

  @IsString()
  packagingCondition!: string;

  @IsBoolean()
  donorSafetyConfirmed!: boolean;

  @IsOptional()
  @IsBoolean()
  isDraft?: boolean;
}
