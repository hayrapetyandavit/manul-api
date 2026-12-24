import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from 'src/prisma/prisma.service';
import { ServiceTypesController } from './service-types.controller';
import { ServiceTypesService } from './service-types.service';

describe('Service types', () => {
  let controller: ServiceTypesController;
  const prisma = {
    serviceType: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  const orderBy = [{ sortOrder: 'asc' }, { name: 'asc' }];

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ServiceTypesController],
      providers: [
        ServiceTypesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    controller = module.get(ServiceTypesController);
  });

  it('lists active types, and every type for admins', async () => {
    await controller.findActive();
    expect(prisma.serviceType.findMany).toHaveBeenLastCalledWith({
      where: { isActive: true },
      orderBy,
    });

    await controller.findAll();
    expect(prisma.serviceType.findMany).toHaveBeenLastCalledWith({ orderBy });
  });

  it('creates a type and updates it by code', async () => {
    const dto = {
      code: 'GROOMING',
      name: 'Grooming',
      overnight: false,
      sortOrder: 50,
    };
    await controller.create(dto);
    expect(prisma.serviceType.create).toHaveBeenCalledWith({ data: dto });

    await controller.update('GROOMING', { isActive: false });
    expect(prisma.serviceType.update).toHaveBeenCalledWith({
      where: { code: 'GROOMING' },
      data: { isActive: false },
    });
  });
});
