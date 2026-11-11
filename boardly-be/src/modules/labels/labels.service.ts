import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Label } from './label.entity';
import { CreateLabelDto } from './dto/create-label.dto';

@Injectable()
export class LabelsService {
  constructor(
    @InjectRepository(Label)
    private readonly labelsRepo: Repository<Label>,
  ) {}

  async create(projectId: string, dto: CreateLabelDto) {
    const exists = await this.labelsRepo.exists({ where: { projectId, name: dto.name } });
    if (exists) {
      throw new ConflictException(`Label "${dto.name}" already exists in this project`);
    }

    try {
      const label = await this.labelsRepo.save(
        this.labelsRepo.create({ projectId, name: dto.name }),
      );
      return { id: label.id, name: label.name };
    } catch (err: any) {
      // Two admins creating the same label at once: the unique index catches it
      if ((err?.driverError?.code ?? err?.code) === '23505') {
        throw new ConflictException(`Label "${dto.name}" already exists in this project`);
      }
      throw err;
    }
  }

  async findAll(projectId: string) {
    const labels = await this.labelsRepo.find({
      where: { projectId },
      order: { name: 'ASC' },
    });
    return labels.map((l) => ({ id: l.id, name: l.name }));
  }

  async remove(projectId: string, labelId: string): Promise<void> {
    // projectId in the condition: an admin of project A can't delete project B's label
    const result = await this.labelsRepo.delete({ id: labelId, projectId });
    if (!result.affected) {
      throw new NotFoundException('Label not found');
    }
  }
}