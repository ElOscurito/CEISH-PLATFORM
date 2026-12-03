import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { AuthGuard, RolesGuard } from "../../../common/guards";
import { CurrentUser, Roles } from "../../../common/decorators";
import type { SessionUser } from "../../../common/auth/session.util";
import { PrismaService } from "../../../common/prisma/prisma.service";
import { SubmissionsModule } from "../../submissions/submissions.module";
import { SubmissionsService } from "../../submissions/submissions.service";
import { generateReport, Note, notesFor } from "./report";

function validate(note: Note) {
  const box = note?.bounding_box;
  if (
    !box ||
    ![box.x, box.y, box.width, box.height].every(Number.isFinite) ||
    Math.min(box.x, box.y) < 0 ||
    Math.min(box.width, box.height) <= 0 ||
    box.x + box.width > 100.000001 ||
    box.y + box.height > 100.000001 ||
    !Number.isSafeInteger(note.page_number) ||
    note.page_number < 1 ||
    note.page_number > 100000 ||
    !["minor", "medium", "major"].includes(note.severity) ||
    typeof note.annotation_text !== "string" ||
    !note.annotation_text.trim() ||
    note.annotation_text.length > 4000
  )
    throw new BadRequestException("Observación o región inválida");
}

@Controller("ext/visual-annotations/:submission")
@UseGuards(AuthGuard, RolesGuard)
class VisualAnnotationsController {
  constructor(
    private db: PrismaService,
    private submissions: SubmissionsService,
  ) {}

  private async access(id: string, user: SessionUser) {
    if (!(await this.submissions.canAccessSubmission(user.id, user.role, id)))
      throw new ForbiddenException();
  }

  private async write(
    id: string,
    user: SessionUser,
    action: (tx: Prisma.TransactionClient) => Promise<unknown>,
  ) {
    await this.access(id, user);
    return this.db.$transaction(async (tx) => {
      const [review] = await tx.$queryRaw<
        { status: string }[]
      >`SELECT r.status FROM reviews r JOIN submissions s ON s.id=r.submission_id
        WHERE r.submission_id=${id}::uuid AND r.reviewer_id=${user.id}::uuid AND lower(s.document_name) LIKE '%.docx' FOR UPDATE OF r`;
      if (!review) throw new ForbiddenException();
      if (review.status === "completed")
        throw new ConflictException("La revisión está cerrada");
      await action(tx);
      return notesFor(tx, id);
    });
  }

  @Get()
  @Roles("evaluator", "admin", "student")
  async list(
    @Param("submission", ParseUUIDPipe) id: string,
    @CurrentUser() user: SessionUser,
  ) {
    await this.access(id, user);
    if (user.role === "student") {
      const review = await this.db.review.findUnique({
        where: { submissionId: id },
        select: { status: true },
      });
      if (review?.status !== "completed")
        throw new ForbiddenException("La revisión sigue abierta");
    }
    return notesFor(this.db, id);
  }

  @Post()
  @Roles("evaluator")
  create(
    @Param("submission", ParseUUIDPipe) id: string,
    @CurrentUser() user: SessionUser,
    @Body() n: Note,
  ) {
    validate(n);
    return this.write(
      id,
      user,
      (tx) => tx.$executeRaw`INSERT INTO ext_visual_annotations
      (submission_id,document_id,reviewer_id,page_number,bounding_box,annotation_text,severity)
      SELECT s.id,d.id,${user.id}::uuid,${n.page_number},${JSON.stringify(n.bounding_box)}::jsonb,${n.annotation_text.trim()},${n.severity}
      FROM submissions s LEFT JOIN submission_documents d ON d.submission_id=s.id AND d.document_path=s.document_path WHERE s.id=${id}::uuid`,
    );
  }

  @Put(":annotation")
  @Roles("evaluator")
  update(
    @Param("submission", ParseUUIDPipe) id: string,
    @Param("annotation", ParseUUIDPipe) key: string,
    @CurrentUser() user: SessionUser,
    @Body() n: Note,
  ) {
    validate(n);
    return this.write(id, user, async (tx) => {
      if (
        !(await tx.$executeRaw`UPDATE ext_visual_annotations SET page_number=${n.page_number},bounding_box=${JSON.stringify(n.bounding_box)}::jsonb,
        annotation_text=${n.annotation_text.trim()},severity=${n.severity},updated_at=now() WHERE id=${key}::uuid AND submission_id=${id}::uuid AND reviewer_id=${user.id}::uuid`)
      )
        throw new NotFoundException();
    });
  }

  @Delete(":annotation")
  @Roles("evaluator")
  remove(
    @Param("submission", ParseUUIDPipe) id: string,
    @Param("annotation", ParseUUIDPipe) key: string,
    @CurrentUser() user: SessionUser,
  ) {
    return this.write(id, user, async (tx) => {
      if (
        !(await tx.$executeRaw`DELETE FROM ext_visual_annotations WHERE id=${key}::uuid AND submission_id=${id}::uuid AND reviewer_id=${user.id}::uuid`)
      )
        throw new NotFoundException();
    });
  }

  @Get("report")
  async report(
    @Param("submission", ParseUUIDPipe) id: string,
    @CurrentUser() user: SessionUser,
  ) {
    await this.access(id, user);
    const file = await this.db.$transaction(async (tx) => {
      const review = await tx.review.findUnique({
        where: { submissionId: id },
      });
      if (review?.status !== "completed") throw new NotFoundException();
      const read = () =>
        tx.$queryRaw<
          { content: Buffer }[]
        >`SELECT content FROM ext_visual_reports WHERE submission_id=${id}::uuid`;
      let [row] = await read();
      if (!row) {
        await generateReport(tx, id);
        [row] = await read();
      }
      if (!row) throw new NotFoundException();
      return row.content;
    });
    return new StreamableFile(file, {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      disposition: 'attachment; filename="Informe-de-observaciones.docx"',
    });
  }
}

@Module({
  imports: [SubmissionsModule],
  controllers: [VisualAnnotationsController],
})
export class VisualAnnotationsModule {}
