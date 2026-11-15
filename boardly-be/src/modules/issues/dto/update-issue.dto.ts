import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { IssuePriority, IssueType } from '../issues.enum';

export class UpdateIssueDto {
  @ValidateIf((_, value) => value !== undefined)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title?: string;

  @IsOptional() // null is allowed on purpose: it clears the description
  @IsString()
  @MaxLength(10000)
  description?: string | null;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(IssueType)
  type?: IssueType;

  @ValidateIf((_, value) => value !== undefined)
  @IsEnum(IssuePriority)
  priority?: IssuePriority;

  @IsOptional() // null is allowed on purpose: it unassigns
  @ValidateIf((_, value) => value !== undefined && value !== 'me')
  @IsUUID()
  assigneeId?: string | null;
}