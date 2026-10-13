"use client";

import { Check, Phone } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Select, Textarea } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Tag } from "@/components/ui/tag";
import { toast } from "@/components/ui/toast";
import { Tooltip } from "@/components/ui/tooltip";
import { STATUS_COLORS } from "@/lib/palette";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 border-b border-line pb-1 text-sm font-semibold text-muted">{title}</h2>
      {children}
    </section>
  );
}

export function Showcase() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PageHeader title="Design system" description="Every shared component. Toggle the theme in the sidebar to check both." actions={<Button variant="primary">Primary action</Button>} />

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary">Primary</Button>
          <Button>Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="primary" loading>Loading</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm">Small</Button>
          <Button><Phone className="size-3.5" aria-hidden />With icon</Button>
          <Tooltip text="No phone number on file"><Button disabled>Call</Button></Tooltip>
        </div>
      </Section>

      <Section title="Status tags">
        <div className="flex flex-wrap gap-2">
          {STATUS_COLORS.map((c) => <Tag key={c} color={c}>{c}</Tag>)}
        </div>
      </Section>

      <Section title="Form fields">
        <div className="grid max-w-md gap-3">
          <Input label="Name" placeholder="Ada Lovelace" />
          <Input label="Email" type="email" defaultValue="not-an-email" error="Enter a valid email address" />
          <Select label="Decision" defaultValue="PENDING"><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="DECLINED">Declined</option></Select>
          <Textarea label="Note" hint="Plain text, up to 2000 characters" />
        </div>
      </Section>

      <Section title="Table">
        <Table>
          <THead><TR><TH>Name</TH><TH>Status</TH><TH>Decision</TH><TH /></TR></THead>
          <TBody>
            <TR><TD>Marisol Patel</TD><TD><Tag color="green">Interview set</Tag></TD><TD><Tag color="green">Approved</Tag></TD><TD className="text-right"><Button size="sm" variant="ghost"><Check className="size-3.5" aria-hidden />Approve</Button></TD></TR>
            <TR><TD>Devon Brooks</TD><TD><Tag color="gray">Pending</Tag></TD><TD><Tag color="gray">Pending</Tag></TD><TD className="text-right"><Button size="sm" variant="ghost">Approve</Button></TD></TR>
          </TBody>
        </Table>
      </Section>

      <Section title="Dialog and toast">
        <div className="flex gap-2">
          <Button onClick={() => setOpen(true)}>Open dialog</Button>
          <Button onClick={() => toast.success("Saved")}>Success toast</Button>
          <Button onClick={() => toast.error("Something went wrong")}>Error toast</Button>
        </div>
        <Dialog open={open} onOpenChange={setOpen} title="Delete status?" description="Applicants using it keep working; hide it instead to keep history.">
          <div className="flex justify-end gap-2"><Button onClick={() => setOpen(false)}>Cancel</Button><Button variant="danger" onClick={() => setOpen(false)}>Delete</Button></div>
        </Dialog>
      </Section>

      <Section title="Empty state">
        <EmptyState title="No applicants yet" action={<Button variant="primary">Copy apply link</Button>}>Applicants show up here when someone submits the apply form.</EmptyState>
      </Section>
    </>
  );
}
