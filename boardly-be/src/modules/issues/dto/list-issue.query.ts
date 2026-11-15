import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayUnique, IsArray, IsBoolean, IsEnum, IsIn, IsInt,
  IsOptional, IsString, IsUUID, Max, MaxLength, Min,
  ValidateIf,
} from 'class-validator';
import { toArray, toBoolean } from '../../../common/utils/to-array';
import { IssuePriority, IssueStatus, IssueType } from '../issues.enum';

export const ISSUE_SORT_FIELDS = ['number', 'createdAt', 'updatedAt'] as const;
export type IssueSortField = (typeof ISSUE_SORT_FIELDS)[number];

export class ListIssuesQueryDto {
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @ArrayUnique()
  @IsEnum(IssueStatus, { each: true })
  status?: IssueStatus[];

  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @ArrayUnique()
  @IsEnum(IssueType, { each: true })
  type?: IssueType[];

  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @ArrayUnique()
  @IsEnum(IssuePriority, { each: true })
  priority?: IssuePriority[];

  @IsOptional()
  @ValidateIf((_, value) => value !== undefined && value !== 'me')
  @IsUUID()
  assigneeId?: string;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  unassigned?: boolean;

  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  labelIds?: string[];

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsIn(ISSUE_SORT_FIELDS)
  sort: IssueSortField = 'number';

  @IsIn(['asc', 'desc'])
  order: 'asc' | 'desc' = 'desc';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}