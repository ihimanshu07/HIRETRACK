"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, Mail, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Empty, Section } from "@/components/app/section";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  createContactAction,
  deleteContactAction,
  updateContactAction,
} from "@/lib/actions/applications";
import { contactSchema, type ContactFormInput } from "@/lib/validations/application";

export type ContactRow = {
  id: string;
  name: string;
  role: string | null;
  email: string | null;
  linkedinUrl: string | null;
  phone: string | null;
  notes: string | null;
};

const EMPTY: ContactFormInput = {
  name: "",
  role: "",
  email: "",
  linkedinUrl: "",
  phone: "",
  notes: "",
};

function toFormValues(contact: ContactRow): ContactFormInput {
  return {
    name: contact.name,
    role: contact.role ?? "",
    email: contact.email ?? "",
    linkedinUrl: contact.linkedinUrl ?? "",
    phone: contact.phone ?? "",
    notes: contact.notes ?? "",
  };
}

export function ContactsSection({
  applicationId,
  contacts,
}: {
  applicationId: string;
  contacts: ContactRow[];
}) {
  // null = closed; "new" = adding; a ContactRow = editing that contact.
  const [editing, setEditing] = useState<ContactRow | "new" | null>(null);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    handleSubmit,
    getValues,
    reset,
    setError,
    formState: { errors },
  } = useForm<ContactFormInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: EMPTY,
  });

  const open = (target: ContactRow | "new") => {
    reset(target === "new" ? EMPTY : toFormValues(target));
    setEditing(target);
  };

  const onSubmit = () => {
    const values = getValues();
    const target = editing;

    if (!target) {
      return;
    }

    startTransition(async () => {
      const result =
        target === "new"
          ? await createContactAction(applicationId, values)
          : await updateContactAction(target.id, values);

      if (result.ok) {
        toast.success(target === "new" ? "Contact added" : "Contact updated");
        setEditing(null);
        return;
      }

      if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          if (message) {
            setError(field as keyof ContactFormInput, { message });
          }
        }
      }

      if (result.message) {
        toast.error(result.message);
      }
    });
  };

  const remove = (contact: ContactRow) => {
    startTransition(async () => {
      const result = await deleteContactAction(contact.id);

      if (result.ok) {
        toast.success(`Removed ${contact.name}`);
      } else {
        toast.error(result.message ?? "Could not remove the contact.");
      }
    });
  };

  return (
    <Section
      id="contacts"
      title="People"
      action={
        <Button size="sm" variant="outline" onClick={() => open("new")}>
          <Plus className="size-4" aria-hidden />
          Add person
        </Button>
      }
    >
      {contacts.length === 0 ? (
        <Empty>
          Nobody recorded yet. Add the recruiter, the person who referred you,
          or whoever you spoke to — so you know who to chase.
        </Empty>
      ) : (
        <ul className="flex flex-col divide-y">
          {contacts.map((contact) => (
            <li key={contact.id} className="flex items-start justify-between gap-4 py-3">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="flex flex-wrap items-baseline gap-x-2.5 text-sm font-medium">
                  <span>{contact.name}</span>
                  {contact.role ? (
                    <span className="font-normal text-muted-foreground">{contact.role}</span>
                  ) : null}
                </p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  {contact.email ? (
                    <a
                      href={`mailto:${contact.email}`}
                      className="flex items-center gap-1 hover:text-foreground"
                    >
                      <Mail className="size-3" aria-hidden />
                      {contact.email}
                    </a>
                  ) : null}

                  {contact.linkedinUrl ? (
                    <a
                      href={contact.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 hover:text-foreground"
                    >
                      <ExternalLink className="size-3" aria-hidden />
                      LinkedIn
                    </a>
                  ) : null}

                  {contact.phone ? (
                    <span className="flex items-center gap-1">
                      <Phone className="size-3" aria-hidden />
                      {contact.phone}
                    </span>
                  ) : null}
                </div>

                {contact.notes ? (
                  <p className="text-xs text-muted-foreground">{contact.notes}</p>
                ) : null}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => open(contact)}
                  aria-label={`Edit ${contact.name}`}
                >
                  <Pencil className="size-4" aria-hidden />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  disabled={isPending}
                  onClick={() => remove(contact)}
                  aria-label={`Remove ${contact.name}`}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(next) => !next && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "Add contact" : "Edit contact"}</DialogTitle>
            <DialogDescription>
              Anyone worth following up with: a recruiter, a referrer, the hiring manager.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
            <FieldGroup>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={Boolean(errors.name)}>
                  <FieldLabel htmlFor="contact-name">Name</FieldLabel>
                  <Input
                    id="contact-name"
                    aria-invalid={Boolean(errors.name)}
                    {...register("name")}
                  />
                  <FieldError errors={[errors.name]} />
                </Field>

                <Field data-invalid={Boolean(errors.role)}>
                  <FieldLabel htmlFor="contact-role">Role</FieldLabel>
                  <Input
                    id="contact-role"
                    placeholder="Technical recruiter"
                    aria-invalid={Boolean(errors.role)}
                    {...register("role")}
                  />
                  <FieldError errors={[errors.role]} />
                </Field>
              </div>

              <Field data-invalid={Boolean(errors.email)}>
                <FieldLabel htmlFor="contact-email">Email</FieldLabel>
                <Input
                  id="contact-email"
                  type="email"
                  aria-invalid={Boolean(errors.email)}
                  {...register("email")}
                />
                <FieldError errors={[errors.email]} />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={Boolean(errors.linkedinUrl)}>
                  <FieldLabel htmlFor="contact-linkedin">LinkedIn</FieldLabel>
                  <Input
                    id="contact-linkedin"
                    placeholder="linkedin.com/in/…"
                    aria-invalid={Boolean(errors.linkedinUrl)}
                    {...register("linkedinUrl")}
                  />
                  <FieldError errors={[errors.linkedinUrl]} />
                </Field>

                <Field data-invalid={Boolean(errors.phone)}>
                  <FieldLabel htmlFor="contact-phone">Phone</FieldLabel>
                  <Input
                    id="contact-phone"
                    aria-invalid={Boolean(errors.phone)}
                    {...register("phone")}
                  />
                  <FieldError errors={[errors.phone]} />
                </Field>
              </div>

              <Field data-invalid={Boolean(errors.notes)}>
                <FieldLabel htmlFor="contact-notes">Notes</FieldLabel>
                <Textarea
                  id="contact-notes"
                  rows={3}
                  aria-invalid={Boolean(errors.notes)}
                  {...register("notes")}
                />
                <FieldError errors={[errors.notes]} />
              </Field>
            </FieldGroup>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving…" : "Save contact"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Section>
  );
}
