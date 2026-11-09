import { IsEnum } from 'class-validator';
import { IssueStatus } from '../issues.enum';

export class UpdateIssueStatusDto {
  @IsEnum(IssueStatus)
  status: IssueStatus;
}