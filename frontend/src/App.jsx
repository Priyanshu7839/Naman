import React, { useEffect, useId, useRef, useState } from "react";
import {
  LayoutDashboard,
  UsersRound,
  MessageCircle,
  Workflow,
  Inbox,
  Layers3,
  Settings as SettingsIcon,
  ShieldCheck,
  Upload,
  Plus,
  Search,
  Bell,
  LogOut,
  ChevronRight,
  FileText,
  Check,
  Clock,
  Phone,
  BarChart3,
  Pencil,
  X,
  Download,
} from "lucide-react";
import {
  initialData,
  cleanPhone,
  findAnswer,
  parseContacts,
  downloadTemplate,
} from "./data";
import {
  addAdminContact,
  updateAdminContact,
  getAdminContacts,
  getAdminTickets,
  updateAdminTicketStatus,
  getAdminSettings,
  updateAdminSettings,
  createAdminUser,
  getCurrentAdmin,
  getAdminServices,
  createAdminService,
  updateAdminService,
  importAdminContacts as importContactsToBackend,
  loginAdmin,
  logoutAdmin,
} from "./apicalls.jsx";

const NAV = [
  ["Overview", LayoutDashboard],
  ["Contacts", UsersRound],
  ["Services", Layers3],
  // ["Conversations", MessageCircle],
  ["Tickets", Inbox],
  ["Settings", SettingsIcon],
];
function toDashboardService(node) {
  const questions = (node.children || []).filter((child) => child.status !== "retired");
  return {
    id: node.id,
    name: node.title,
    description: node.prompt || node.description || "",
    desk: "Support requests",
    active: node.status === "approved",
    fields: questions.map((child) => ({
      id: child.id,
      label: child.title,
      required: true,
    })),
  };
}
function Flag({ className = "" }) {
  return (
    <svg
      className={`india-flag ${className}`}
      viewBox="0 0 48 32"
      role="img"
      aria-label="Indian flag"
    >
      <rect
        x="1"
        y="1"
        width="46"
        height="30"
        rx="2"
        fill="#fff"
        stroke="#dbe3d9"
        strokeWidth="1"
      />
      <path d="M3 2h42a2 2 0 0 1 2 2v7H1V4a2 2 0 0 1 2-2Z" fill="#ff9933" />
      <path d="M1 21h46v7a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2Z" fill="#138808" />
      <circle
        cx="24"
        cy="16"
        r="4.1"
        stroke="#1a3c78"
        strokeWidth=".8"
        fill="none"
      />
      {Array.from({ length: 24 }, (_, i) => {
        let a = (i * Math.PI) / 12;
        return (
          <path
            key={i}
            d={`M24 16l${(3.9 * Math.cos(a)).toFixed(2)} ${(3.9 * Math.sin(a)).toFixed(2)}`}
            stroke="#1a3c78"
            strokeWidth=".36"
          />
        );
      })}
      <circle cx="24" cy="16" r=".5" fill="#1a3c78" />
    </svg>
  );
}
function Brand() {
  return (
    <div className="brand">
      <div className="brand-mark">
        <ShieldCheck />
      </div>
      <div>
        <strong>Naman WhatsApp</strong>
        <small>
        SUPPORT <Flag />
        </small>
      </div>
    </div>
  );
}
function Btn({ children, variant = "", className = "", ...props }) {
  return (
    <button className={`btn ${variant} ${className}`} {...props}>
      {children}
    </button>
  );
}
function Header({ eyebrow, title, subtitle, action }) {
  return (
    <div className="heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p className="sub">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
function Card({ title, subtitle, action, children, className = "" }) {
  return (
    <section className={`card ${className}`}>
      <div className="card-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p className="sub">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
function Badge({ children, tone = "" }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
function Notice({ children }) {
  return <div className="notice">{children}</div>;
}
function Empty({ icon: Icon = Inbox, title, children, action }) {
  return (
    <div className="empty">
      <Icon />
      <b>{title}</b>
      {children}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
function Table({ headers, rows }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={headers.length} className="text-center py-9">
                No matching records
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
function SkeletonRows({ columns = 6, rows = 5 }) {
  return <div className="table-wrap"><table className="table"><thead><tr>{Array.from({ length: columns }, (_, i) => <th key={i}><span className="skeleton-block" /></th>)}</tr></thead><tbody>{Array.from({ length: rows }, (_, row) => <tr key={row}>{Array.from({ length: columns }, (_, col) => <td key={col}><span className="skeleton-block" /></td>)}</tr>)}</tbody></table></div>;
}
function Pager({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return <div className="pager"><Btn disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</Btn><span>Page {page} of {pages}</span><Btn disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</Btn></div>;
}
function Field({ label, children, hint, wide = false }) {
  const id = useId();
  return (
    <div className={`field ${wide ? "wide" : ""}`}>
      <label htmlFor={id}>{label}</label>
      {React.cloneElement(children, { id })}
      {hint && <small>{hint}</small>}
    </div>
  );
}
function Modal({ title, subtitle, onClose, children }) {
  return (
    <div
      className="modal-back"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <button className="close" aria-label="Close" onClick={onClose}>
          <X size={16} />
        </button>
        <h2>{title}</h2>
        {subtitle && <p className="sub">{subtitle}</p>}
        {children}
      </div>
    </div>
  );
}
const fd = (e) => Object.fromEntries(new FormData(e.currentTarget));
function Login({ onLogin, notice }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="login">
      {notice && <div id="toast" className="show" role="status">{notice}</div>}
      <section className="login-left">
        <Brand />
        <form
          className="login-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            setSubmitting(true);
            const values = fd(e);
            try {
              await onLogin(values.email.trim(), values.password);
            } catch (err) {
              setError(err.message || "Unable to sign in.");
            } finally {
              setSubmitting(false);
            }
          }}
        >
          <span className="eyebrow">Operations portal</span>
          <h1>Welcome Back.</h1>
          <p className="capitalize">
            A calm, organised home for every member conversation, request, and
            follow-up.
          </p>
          <Field label="Work Email">
            <input
              name="email"
              type="email"
              placeholder="name@organisation.in"
              autoComplete="username"
              required
            />
          </Field>
          <Field label="Password">
            <input
              name="password"
              type="password"
              placeholder="Enter your password"
              autoComplete="current-password"
              required
            />
          </Field>
          {error && <div className="notice" role="alert">{error}</div>}
          <Btn variant="primary" type="submit" disabled={submitting}>
            {submitting ? "Signing in…" : "Sign In"}
          </Btn>
        
        </form>
       
      </section>
      <section className="login-right">
        <div className="login-panel">
          <div className="float">
            <div className="row">
              <b>Member support</b>
              <span className="flag-with-label">
                <Flag /> Sample conversation
              </span>
            </div>
            <div className="msg">
              Hello. I need help with my registration.
              <br />
              <br />
              <b>Of course. May I have your name and service ID?</b>
            </div>
          </div>
          <span className="kicker">CLEAR FROM FIRST CONTACT</span>
          <h2>
            Every message reaches
            <br />
            the right hands.
          </h2>
          <p>
            From first enquiry to final resolution, a single workspace for the
            people who serve and the people who support them.
          </p>
        </div>
      </section>
    </div>
  );
}

function ServiceEditor({ service, initialPosition, saving, error, onSave, onClose }) {
  const [questions, setQuestions] = useState(() => (service?.children || [])
    .filter((question) => service?.status === "retired" || question.status !== "retired")
    .map((question) => ({
    key: `existing-${question.id}`,
    id: question.id,
    title: question.title,
    title_hi: question.title_hi || "",
    description: question.description || "",
    description_hi: question.description_hi || "",
    prompt: question.prompt || "",
    prompt_hi: question.prompt_hi || "",
  })));

  function updateQuestion(index, field, value) {
    setQuestions((current) => current.map((question, i) =>
      i === index ? { ...question, [field]: value } : question,
    ));
  }

  return (
    <Modal
      title={service ? "Configure service" : "Add service"}
      subtitle="Set the service menu and the leaf questions that collect a support request."
      onClose={onClose}
    >
      <form
        className="form-grid mt-5"
        onSubmit={(e) => {
          e.preventDefault();
          const values = fd(e);
          onSave({
            title: values.title.trim(),
            title_hi: values.title_hi.trim(),
            description: values.description.trim(),
            description_hi: values.description_hi.trim(),
            prompt: values.prompt.trim(),
            prompt_hi: values.prompt_hi.trim(),
            position: Number(values.position),
            min_role: Number(values.min_role),
            status: values.status,
            children: questions.map(({ id, title, title_hi, description, description_hi, prompt, prompt_hi }) => ({
              ...(id ? { id } : {}),
              title: title.trim(),
              title_hi: title_hi.trim(),
              description: description.trim(),
              description_hi: description_hi.trim(),
              prompt: prompt.trim(),
              prompt_hi: prompt_hi.trim(),
            })),
          });
        }}
      >
        <Field label="Service name · WhatsApp menu label" wide>
          <input name="title" required maxLength={24} defaultValue={service?.title || ""} />
        </Field>
        <Field label="Service name · Hindi menu label" hint="Optional; English is used when blank." wide>
          <input name="title_hi" maxLength={24} defaultValue={service?.title_hi || ""} />
        </Field>
        <Field label="Description · optional menu detail" wide>
          <input name="description" maxLength={72} defaultValue={service?.description || ""} />
        </Field>
        <Field label="Description · Hindi" hint="Optional; English is used when blank." wide>
          <input name="description_hi" maxLength={72} defaultValue={service?.description_hi || ""} />
        </Field>
        <Field
          label="Information shown to member · prompt"
          hint="Shown when the member opens this service. For a leaf service, it is shown before the member types their request."
          wide
        >
          <textarea name="prompt" maxLength={1024} defaultValue={service?.prompt || ""} />
        </Field>
        <Field label="Information shown to member · Hindi prompt" hint="Optional; English is used when blank." wide>
          <textarea name="prompt_hi" maxLength={1024} defaultValue={service?.prompt_hi || ""} />
        </Field>
        <Field label="Menu position">
          <input name="position" type="number" min={0} max={32767} defaultValue={service?.position ?? initialPosition} required />
        </Field>
        <Field label="Minimum user role">
          <input name="min_role" type="number" min={1} max={32767} defaultValue={service?.min_role ?? 1} required />
        </Field>
        <Field label="Publication status">
          <select name="status" defaultValue={service?.status || "approved"}>
            <option value="draft">Draft · hidden from WhatsApp</option>
            <option value="approved">Approved · available in WhatsApp</option>
            <option value="retired">Retired · hidden from WhatsApp</option>
          </select>
        </Field>

        <div className="field wide">
          <label>Sub questions · leaf options</label>
          <p className="sub mb-3">When a member selects a leaf, the bot asks them to type their request. Each leaf inherits this service’s role and publication status; its menu position follows this list.</p>
          <div className="grid gap-3">
            {questions.map((question, index) => (
              <div className="card p-4" key={question.key}>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <b className="text-sm">Sub question {index + 1}</b>
                  <button
                    type="button"
                    className="textlink"
                    onClick={() => setQuestions((current) => current.filter((_, i) => i !== index))}
                  >
                    Remove
                  </button>
                </div>
                <Field label="Question · WhatsApp option label">
                  <input
                    value={question.title}
                    maxLength={24}
                    required
                    onChange={(e) => updateQuestion(index, "title", e.target.value)}
                  />
                </Field>
                <Field label="Question · Hindi option label" hint="Optional; English is used when blank.">
                  <input
                    value={question.title_hi}
                    maxLength={24}
                    onChange={(e) => updateQuestion(index, "title_hi", e.target.value)}
                  />
                </Field>
                <Field label="Description · optional">
                  <input
                    value={question.description}
                    maxLength={72}
                    onChange={(e) => updateQuestion(index, "description", e.target.value)}
                  />
                </Field>
                <Field label="Description · Hindi" hint="Optional; English is used when blank.">
                  <input
                    value={question.description_hi}
                    maxLength={72}
                    onChange={(e) => updateQuestion(index, "description_hi", e.target.value)}
                  />
                </Field>
                <Field label="Prompt shown after selection · optional">
                  <textarea
                    value={question.prompt}
                    maxLength={1024}
                    onChange={(e) => updateQuestion(index, "prompt", e.target.value)}
                  />
                </Field>
                <Field label="Prompt shown after selection · Hindi" hint="Optional; English is used when blank.">
                  <textarea
                    value={question.prompt_hi}
                    maxLength={1024}
                    onChange={(e) => updateQuestion(index, "prompt_hi", e.target.value)}
                  />
                </Field>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="textlink mt-3 inline-flex items-center gap-1"
            onClick={() => setQuestions((current) => [...current, {
              key: `new-${Date.now()}-${current.length}`,
              title: "",
              title_hi: "",
              description: "",
              description_hi: "",
              prompt: "",
              prompt_hi: "",
            }])}
          >
            <Plus size={14} /> Add a sub question
          </button>
        </div>

        {error && <div className="notice text-[#9c4d37] field wide" role="alert">{error}</div>}
        <div className="field wide flex justify-end gap-2">
          <Btn type="button" onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" disabled={saving}>
            {saving ? "Saving…" : "Save service"}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

export default function App() {
  const [data, setData] = useState(initialData),
    [user, setUser] = useState(null),
    [authChecking, setAuthChecking] = useState(true),
    [sessionNotice, setSessionNotice] = useState(""),
    [contactRows, setContactRows] = useState([]),
    [contactsLoading, setContactsLoading] = useState(false),
    [contactsError, setContactsError] = useState(""),
    [contactsTotal, setContactsTotal] = useState(0),
    [contactsPage, setContactsPage] = useState(1),
    [contactsSearch, setContactsSearch] = useState(""),
    [contactsReload, setContactsReload] = useState(0),
    [contactSaving, setContactSaving] = useState(false),
    [contactSaveError, setContactSaveError] = useState(""),
    [serviceRows, setServiceRows] = useState([]),
    [servicesLoading, setServicesLoading] = useState(false),
    [servicesError, setServicesError] = useState(""),
    [servicesReload, setServicesReload] = useState(0),
    [servicesPage, setServicesPage] = useState(1),
    [servicesPages, setServicesPages] = useState(1),
    [servicesTotal, setServicesTotal] = useState(0),
    [servicesMaxPosition, setServicesMaxPosition] = useState(-1),
    [ticketRows, setTicketRows] = useState([]),
    [ticketsLoading, setTicketsLoading] = useState(false),
    [ticketsError, setTicketsError] = useState(""),
    [ticketsPage, setTicketsPage] = useState(1),
    [ticketsPages, setTicketsPages] = useState(1),
    [ticketsTotal, setTicketsTotal] = useState(0),
    [ticketOpenCount, setTicketOpenCount] = useState(0),
    [ticketsReload, setTicketsReload] = useState(0),
    [ticketSaving, setTicketSaving] = useState(false),
    [ticketSaveError, setTicketSaveError] = useState(""),
    [settingsRows, setSettingsRows] = useState([]),
    [settingsLoading, setSettingsLoading] = useState(false),
    [settingsSaving, setSettingsSaving] = useState(false),
    [settingsError, setSettingsError] = useState(""),
    [settingsReload, setSettingsReload] = useState(0),
    [serviceSaving, setServiceSaving] = useState(false),
    [serviceSaveError, setServiceSaveError] = useState(""),
    [page, setPage] = useState("Overview"),
    [modal, setModal] = useState(null),
    [filter, setFilter] = useState(""),
    [serviceSearch, setServiceSearch] = useState(""),
    [statusFilter, setStatusFilter] = useState("All statuses"),
    [intakeTab, setIntakeTab] = useState("Questions & answers"),
    [chatTest, setChatTest] = useState(""),
    [chat, setChat] = useState(null),
    [pending, setPending] = useState([]),
    [uploadName, setUploadName] = useState(""),
    [importError, setImportError] = useState(""),
    [toast, setToast] = useState(""),
    [adminUserSaving, setAdminUserSaving] = useState(false),
    [adminUserError, setAdminUserError] = useState("");
  const navRef = useRef(null),
    toastTimer = useRef(null);
  const adminDisplayName = user?.name?.trim() || user?.email || "Admin";
  const adminInitial = adminDisplayName.charAt(0).toUpperCase();
  useEffect(() => {
    // Remove data saved by the supplied preview-only sign-in before auth was added.
    sessionStorage.removeItem("fielddesk-data");
    sessionStorage.removeItem("fielddesk-user");
  }, []);
  useEffect(() => {
    const expireSession = () => {
      setUser(null);
      setModal(null);
      setSessionNotice("Your sign-in session is missing or has expired. Please sign in again.");
    };
    globalThis.addEventListener("admin-session-expired", expireSession);
    return () => globalThis.removeEventListener("admin-session-expired", expireSession);
  }, []);
  useEffect(() => {
    let mounted = true;
    getCurrentAdmin()
      .then(({ admin }) => { if (mounted) setUser(admin); })
      .catch((err) => {
        if (!mounted) return;
        setUser(null);
        setSessionNotice(err.status === 401
          ? "Your sign-in session is missing or has expired. Please sign in again."
          : "We could not verify your sign-in. Please sign in again.");
      })
      .finally(() => { if (mounted) setAuthChecking(false); });
    return () => { mounted = false; };
  }, []);
  useEffect(() => {
    if (!user) return undefined;
    let mounted = true;
    setContactsLoading(true);
    setContactsError("");
    getAdminContacts({ search: contactsSearch, page: contactsPage })
      .then((result) => {
        if (!mounted) return;
        setContactRows(result.contacts);
        setContactsTotal(result.total);
      })
      .catch((err) => { if (mounted) setContactsError(err.message); })
      .finally(() => { if (mounted) setContactsLoading(false); });
    return () => { mounted = false; };
  }, [user, contactsSearch, contactsPage, contactsReload]);
  useEffect(() => {
    if (!user) return undefined;
    let mounted = true;
    setServicesLoading(true);
    setServicesError("");
    getAdminServices({ page: servicesPage, search: serviceSearch })
      .then(({ services, pages, total, maxPosition }) => {
        if (!mounted) return;
        setServiceRows(services);
        setServicesPages(pages);
        setServicesTotal(total);
        setServicesMaxPosition(maxPosition);
        setData((prev) => ({ ...prev, services: services.map(toDashboardService) }));
      })
      .catch((err) => {
        if (!mounted) return;
        setServicesError(err.message);
        setServiceRows([]);
        setData((prev) => ({ ...prev, services: [] }));
      })
      .finally(() => { if (mounted) setServicesLoading(false); });
    return () => { mounted = false; };
  }, [user, servicesReload, servicesPage, serviceSearch]);
  useEffect(() => {
    if (!user) return undefined;
    let mounted = true;
    setTicketsLoading(true); setTicketsError("");
    getAdminTickets({ page: ticketsPage, search: filter, status: statusFilter === "All statuses" ? "all" : statusFilter })
      .then((result) => { if (!mounted) return; setTicketRows(result.tickets); setTicketsPage(result.page); setTicketsPages(result.pages); setTicketsTotal(result.total); setTicketOpenCount(result.openCount); })
      .catch((err) => { if (mounted) setTicketsError(err.message); })
      .finally(() => { if (mounted) setTicketsLoading(false); });
    return () => { mounted = false; };
  }, [user, ticketsPage, filter, statusFilter, ticketsReload]);
  useEffect(() => {
    if (!user || page !== "Settings") return undefined;
    let mounted = true; setSettingsLoading(true); setSettingsError("");
    getAdminSettings().then(({ settings }) => { if (mounted) setSettingsRows(settings); })
      .catch((err) => { if (mounted) setSettingsError(err.message); })
      .finally(() => { if (mounted) setSettingsLoading(false); });
    return () => { mounted = false; };
  }, [user, page, settingsReload]);
  useEffect(() => {
    if (user && matchMedia("(max-width:720px)").matches)
      navRef.current
        ?.querySelector(".active")
        ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [page, user]);
  function say(message) {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3500);
  }
  function change(update, activity) {
    setData((prev) => {
      let next =
        typeof update === "function" ? update(prev) : { ...prev, ...update };
      return activity
        ? {
            ...next,
            log: [{ text: activity, time: "Just now" }, ...next.log].slice(
              0,
              8,
            ),
          }
        : next;
    });
  }
  function navigate(to) {
    setPage(to);
    setFilter("");
    setStatusFilter("All statuses");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function signIn(email, password) {
    const { admin } = await loginAdmin(email, password);
    setUser(admin);
    setSessionNotice("");
  }
  async function signOut() {
    try { await logoutAdmin(); } catch { /* Clear local UI even if the session expired. */ }
    setUser(null);
    setContactRows([]);
    setContactsTotal(0);
    setContactsSearch("");
    setContactsPage(1);
    setServiceRows([]);
    setTicketRows([]);
    setTicketsTotal(0);
    setTicketsPage(1);
    setSettingsRows([]);
    setServicesError("");
    setData(initialData());
    setPage("Overview");
    setModal(null);
  }
  const profileFor = (phone) =>
    data.profiles.find((p) => cleanPhone(p.phone) === cleanPhone(phone));
  const contactFor = (phone) =>
    contactRows.find((p) => cleanPhone(p.phone) === cleanPhone(phone));
  const serviceFor = (id) => data.services.find((s) => s.id === id);
  const requestFor = (id) => data.requests.find((r) => r.id === id);
  const requestsFor = (phone) =>
    data.requests.filter((r) => cleanPhone(r.phone) === cleanPhone(phone));
  const threadsFor = (phone) =>
    data.conversations.filter((t) => cleanPhone(t.phone) === cleanPhone(phone));
  function requestId(d) {
    return "REQ-" + (1043 + d.requests.filter((r) => !r.demo).length);
  }
  function startNumber(raw) {
    let phone = raw.trim();
    if (cleanPhone(phone).length < 8) {
      say("Enter a sample phone number with at least 8 digits");
      return;
    }
    setChat({
      phone,
      stage: profileFor(phone) || contactFor(phone) ? "service" : "identity",
      step: 0,
      serviceId: null,
      answers: {},
    });
  }
  function answerQuestion(value) {
    let service = serviceFor(chat.serviceId);
    let answers = {
      ...chat.answers,
      [service.fields[chat.step].label]: value.trim(),
    };
    if (chat.step < service.fields.length - 1) {
      setChat({ ...chat, answers, step: chat.step + 1 });
      return;
    }
    let person = profileFor(chat.phone) ||
      contactFor(chat.phone) || {
        name: "Sample member",
        phone: chat.phone,
        relation: "Member",
      };
    let id = requestId(data);
    let record = {
      id,
      name: person.name,
      phone: chat.phone,
      category: service.desk,
      service: service.name,
      subject: service.name,
      details: "Collected through service intake",
      status: "Pending",
      date: "Just now",
    };
    let thread = {
      phone: chat.phone,
      service: service.name,
      reference: id,
      date: "Just now",
      answers,
    };
    change((prev) => {
      let current = prev.profiles.find(
        (p) => cleanPhone(p.phone) === cleanPhone(chat.phone),
      );
      let profiles = current
        ? prev.profiles.map((p) =>
            p === current
              ? { ...p, services: [...(p.services || []), service.name] }
              : p,
          )
        : [
            ...prev.profiles,
            { ...person, phone: chat.phone, services: [service.name] },
          ];
      return {
        ...prev,
        profiles,
        requests: [record, ...prev.requests],
        conversations: [...prev.conversations, thread],
      };
    }, `${id} from ${person.name} routed to ${service.desk}`);
    setChat({ ...chat, answers, stage: "complete" });
    say(`${id} added to ${service.desk}`);
  }
  async function chooseFile(file) {
    if (!file) return;
    setPending([]);
    setUploadName(file.name);
    setImportError("");
    try {
      let contacts = await parseContacts(file);
      setPending(contacts);
      if (!contacts.length) setImportError("No valid contacts found");
    } catch (err) {
      setImportError(err.message);
    }
  }
  async function importContacts() {
    setContactSaving(true);
    setImportError("");
    try {
      const result = await importContactsToBackend(
        pending.map(({ name, phone }) => ({ name, phone })),
      );
      setContactsSearch("");
      setContactsPage(1);
      setContactsReload((value) => value + 1);
      setPending([]);
      setModal(null);
      say(`${result.imported} contacts saved to the allowlist`);
    } catch (err) {
      setImportError(err.message);
    } finally {
      setContactSaving(false);
    }
  }
  async function saveContact(values) {
    const editingContact = modal?.type === "edit-contact" ? modal.contact : null;
    setContactSaving(true);
    setContactSaveError("");
    try {
      const payload = { name: values.name.trim(), phone: values.phone.trim() };
      if (editingContact) await updateAdminContact(editingContact.id, payload);
      else await addAdminContact(payload);
      setContactsReload((value) => value + 1);
      setModal(null);
      say(editingContact ? `${payload.name} contact updated` : `${payload.name} added to the WhatsApp allowlist`);
    } catch (err) {
      setContactSaveError(err.message);
    } finally {
      setContactSaving(false);
    }
  }
  function saveService(values) {
    setServiceSaving(true);
    setServiceSaveError("");
    const operation = modal.id
      ? updateAdminService(modal.id, values)
      : createAdminService(values);
    operation
      .then(() => {
        if (!modal.id) setServicesPage(Math.max(1, Math.ceil((servicesTotal + 1) / 12)));
        setServicesReload((value) => value + 1);
        setModal(null);
        say("Service saved to the question tree");
      })
      .catch((err) => setServiceSaveError(err.message))
      .finally(() => setServiceSaving(false));
  }
  function saveRule(values) {
    let current = data.rules.find((r) => r.id === modal.id),
      item = {
        q: values.q.trim(),
        a: values.a.trim(),
        category: values.category,
        status: values.status,
      };
    change(
      (prev) => ({
        ...prev,
        rules: current
          ? prev.rules.map((r) => (r.id === current.id ? { ...r, ...item } : r))
          : [{ id: Date.now(), ...item }, ...prev.rules],
      }),
      current ? "Response rule updated" : "Response rule added",
    );
    setModal(null);
    say("Response rule saved");
  }
  function pageContent() {
    switch (page) {
      case "Overview":
        return overview();
      case "Contacts":
        return contacts();
      case "Services":
        return services();
      case "Conversations":
        return conversations();
      case "Tickets":
        return requests();
      default:
        return settings();
    }
  }
  function overview() {
    let stats = [
      [
        "Allowed numbers",
        contactsTotal,
        "Can receive bot replies",
        UsersRound,
        "Contacts",
      ],
      ["Services", serviceRows.length, "Editable question trees", Layers3, "Services"],
      [
        "Tickets",
        ticketsTotal,
        "From WhatsApp queries",
        Inbox,
        "Tickets",
      ],
      ["Routing desks", data.categories.length, "Request categories", Layers3],
    ];
    let steps = [
      [
        "Import the member directory",
        "Upload CSV or Excel contacts to recognise registered members.",
        Upload,
      ],
      [
        "Set questions and answers",
        "Write the reply for each common question.",
        MessageCircle,
      ],
      [
        "Collect new member details",
        "Ask for contact, ID, relationship and officer details.",
        UsersRound,
      ],
      [
        "Route and track requests",
        "Categorise each request and follow it through resolution.",
        Workflow,
      ],
    ];
    let activity = data.log.length
      ? data.log
      : [
          {
            text: "Sample registration request is awaiting review",
            time: "10:42 AM",
          },
          { text: "Sample document request is in progress", time: "9:15 AM" },
          { text: "Workspace is ready to configure", time: "Today" },
        ];
    return (
      <>
        <Header
          eyebrow="Command centre"
          title={`Good day, ${adminDisplayName}.`}
          subtitle="A clear view of conversations, members, and requests across the support desk."
        />
        <section className="hero">
          <div>
            <span className="kicker">THE WORKFLOW, IN ONE PLACE</span>
            <h2>
              Support that feels personal.
              <br />
              Operations that stay organised.
            </h2>
            <p>
              Import members, prepare helpful replies, gather new member
              details, and send every request to the right team.
            </p>
              <Btn onClick={() => navigate("Services")}>
              Explore the workflow <ChevronRight size={16} />
            </Btn>
          </div>
          <div className="hero-art">
            <div className="bubble one">
              <MessageCircle />
              <span className="line" />
              <span className="line short" />
            </div>
            <div className="bubble two">
              <Check />
              <span className="line" />
            </div>
          </div>
        </section>
        <div className="stats">
          {stats.map(([label, value, detail, Icon, destination]) => {
            const contents = <>
              <div className="stat-top">
                <span>{label}</span>
                <span className="stat-icon"><Icon /></span>
              </div>
              <strong>{value}</strong>
              <small>{detail}</small>
            </>;
            return destination ? (
              <button type="button" className="stat stat-link" key={label} onClick={() => navigate(destination)}>
                {contents}
              </button>
            ) : (
              <div className="stat" key={label}>{contents}</div>
            );
          })}
        </div>
        <div className="two-col">
          <Card
            title="How the support flow works"
            subtitle="A guided journey from the first message to a tracked request."
            action={
              <button
                className="textlink"
                onClick={() => navigate("Services")}
              >
                Edit workflow
              </button>
            }
          >
            <div className="workflow">
              {steps.map(([title, description, Icon]) => (
                <div className="step" key={title}>
                  <span className="step-icon">
                    <Icon />
                  </span>
                  <div>
                    <b>{title}</b>
                    <small>{description}</small>
                  </div>
                  <ChevronRight className="chev" />
                </div>
              ))}
            </div>
          </Card>
          <Card
            title="Recent activity"
            subtitle="Actions within this preview workspace."
            action={
              <button className="textlink" onClick={() => navigate("Tickets")}>
                View tickets
              </button>
            }
          >
            <div className="activity">
              {activity.slice(0, 5).map((x, i) => (
                <div className="activity-row" key={i}>
                  <span className="activity-icon">
                    <Check />
                  </span>
                  <div>
                    <b>{x.text}</b>
                    <p>Operations activity</p>
                  </div>
                  <time>{x.time}</time>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </>
    );
  }
  function contacts() {
    return (
      <>
        <Header
          eyebrow="Member directory"
          title="Contacts"
          subtitle="Manage the phone numbers that are allowed to receive WhatsApp bot replies."
          action={
            <div className="flex gap-2">
              <Btn onClick={() => { setContactSaveError(""); setModal({ type: "add-contact" }); }}>
                <Plus size={16} /> Add a number
              </Btn>
              <Btn variant="primary" onClick={() => setModal({ type: "import" })}>
                <Upload size={16} /> Import contacts
              </Btn>
            </div>
          }
        />
        <section className="card">
          <div className="split-head">
            <div>
              <h3>Directory</h3>
              <p className="sub">{contactsTotal} phone numbers in the allowlist</p>
            </div>
            <Btn
              onClick={() => {
                downloadTemplate();
                say("CSV template downloaded");
              }}
            >
              <FileText size={16} /> Download CSV template
            </Btn>
          </div>
          <div className="toolbar">
            <label className="search">
              <Search />
              <input
                placeholder="Search name or phone number"
                value={contactsSearch}
                onChange={(e) => { setContactsSearch(e.target.value); setContactsPage(1); }}
              />
            </label>
          </div>
          {contactsError && <div className="notice text-[#9c4d37]" role="alert">{contactsError}</div>}
          {contactsLoading ? (
            <SkeletonRows columns={3} rows={6} />
          ) : contactRows.length ? (
            <Table
              headers={["Name", "Phone number", "WhatsApp access", "Language", ""]}
              rows={contactRows.map((c) => [
                c.name,
                c.phone,
                c.active ? "Allowed" : "Inactive",
                c.language === "hi" ? "Hindi" : c.language === "en" ? "English" : "Not selected",
                <button
                  type="button"
                  className="contact-edit-action"
                  aria-label={`Edit ${c.name} contact`}
                  title={`Edit ${c.name}`}
                  onClick={() => { setContactSaveError(""); setModal({ type: "edit-contact", contact: c }); }}
                ><Pencil size={15} /></button>,
              ])}
            />
          ) : (
            <Empty
              icon={UsersRound}
              title={contactsSearch ? "No matching phone numbers" : "No phone numbers added yet"}
              action={
                <Btn
                  variant="primary"
                  onClick={() => { setContactSaveError(""); setModal({ type: "add-contact" }); }}
                >
                  <Plus size={16} /> Add a number
                </Btn>
              }
            >
              Add a number or import a CSV/XLSX file with name and phone columns.
            </Empty>
          )}
          {contactsTotal > 100 && (
            <div className="toolbar justify-between mt-4">
              <span className="sub">Page {contactsPage} of {Math.ceil(contactsTotal / 100)}</span>
              <div className="flex gap-2">
                <Btn disabled={contactsPage <= 1} onClick={() => setContactsPage((p) => p - 1)}>Previous</Btn>
                <Btn disabled={contactsPage >= Math.ceil(contactsTotal / 100)} onClick={() => setContactsPage((p) => p + 1)}>Next</Btn>
              </div>
            </div>
          )}
          <Notice>
            Only numbers in this list with Allowed status receive bot replies. Names and phone numbers are saved in the backend database.
          </Notice>
        </section>
      </>
    );
  }
  function services() {
    let shown = serviceRows;
    return (
      <>
        <Header
          eyebrow="Service catalogue"
          title="Services"
          subtitle="Build the question tree members follow before they submit a request."
          action={
            <Btn
              variant="primary"
              onClick={() => { setServiceSaveError(""); setModal({ type: "service" }); }}
            >
              <Plus size={16} /> Add service
            </Btn>
          }
        />
        <Notice>These services are stored in `qa_node`. Approved nodes appear in WhatsApp. Selecting a leaf with no children opens the typed-query ticket step.</Notice>
        {servicesError && <div className="notice text-[#9c4d37]" role="alert">{servicesError}</div>}
        <div className="toolbar">
          <label className="search">
            <Search />
            <input
              value={serviceSearch}
              onChange={(e) => { setServiceSearch(e.target.value); setServicesPage(1); }}
              placeholder="Find a service"
            />
          </label>
        </div>
        {servicesLoading ? (
          <div className="services-grid">{Array.from({ length: 6 }, (_, i) => <article className="service-card" key={i}><span className="skeleton-block" /><span className="skeleton-block" /><span className="skeleton-block" /></article>)}</div>
        ) : shown.length ? (
          <div className="services-grid">
          {shown.map((service) => (
            <article className="service-card" key={service.id}>
              <div className="service-top">
                <span className="service-symbol">
                  <Layers3 />
                </span>
                <Badge tone={service.status === "approved" ? "" : service.status === "draft" ? "amber" : "gray"}>
                  {service.status[0].toUpperCase() + service.status.slice(1)}
                </Badge>
              </div>
              <h3>{service.title}</h3>
              <p>{service.prompt || "No member prompt configured."}</p>
              {service.description && <small className="text-[#829183]">{service.description}</small>}
              {(service.status === "retired" ? service.children : service.children.filter((child) => child.status !== "retired")).length > 0 && (
                <div className="grid gap-1 my-2">
                  <small className="text-[#829183]">Sub questions</small>
                  {(service.status === "retired" ? service.children : service.children.filter((child) => child.status !== "retired")).map((child) => (
                    <div className="grid" key={child.id}>
                      <span className="text-xs text-[#52685a]">• {child.title}</span>
                      {child.description && <small className="text-[#829183]">{child.description}</small>}
                      {child.prompt && <small className="text-[#829183]">Prompt: {child.prompt}</small>}
                    </div>
                  ))}
                </div>
              )}
              <div className="service-foot">
                <span>
                  {(service.status === "retired" ? service.children : service.children.filter((child) => child.status !== "retired")).length} sub question{(service.status === "retired" ? service.children : service.children.filter((child) => child.status !== "retired")).length === 1 ? "" : "s"} · Role {service.min_role}+ · Position {service.position}
                </span>
                <button
                  className="textlink"
                  onClick={() => { setServiceSaveError(""); setModal({ type: "service", id: service.id }); }}
                >
                  Configure
                </button>
              </div>
            </article>
          ))}
          </div>
        ) : (
          <Empty icon={Layers3} title={serviceSearch ? "No matching services" : "No services configured yet"}>
            Add a service to create a top-level question in the WhatsApp menu.
          </Empty>
        )}
        <div className="sub text-center mt-2">{servicesTotal.toLocaleString()} services</div>
        <Pager page={servicesPage} pages={servicesPages} onChange={setServicesPage} />
      </>
    );
  }
  function summary(phone) {
    let p = profileFor(phone) || contactFor(phone),
      reqs = requestsFor(phone),
      threads = threadsFor(phone);
    return (
      <div className="profile-summary">
        <div className="profile-head">
          <span className="avatar">{(p?.name || "?")[0].toUpperCase()}</span>
          <div>
            <b>{p?.name || "Unregistered number"}</b>
            <small>
              {phone} · {p?.relation || "Awaiting identification"}
            </small>
          </div>
        </div>
        {[
          ["Service / dependent ID", p?.id || "Not supplied"],
          ["Referring officer", p?.officer || "Not supplied"],
          ["Service enquiries", threads.length],
          ["Requests", reqs.length],
        ].map(([k, v]) => (
          <div className="detail-row" key={k}>
            <span>{k}</span>
            <b>{v}</b>
          </div>
        ))}
        {threads.length > 0 && (
          <>
            <h4>Service history</h4>
            {threads
              .slice()
              .reverse()
              .slice(0, 4)
              .map((t) => (
                <div className="history-item" key={t.reference}>
                  <b>{t.service}</b>
                  <small>
                    {t.reference} · {t.date}
                  </small>
                </div>
              ))}
          </>
        )}
      </div>
    );
  }
  function conversations() {
    let p = chat && (profileFor(chat.phone) || contactFor(chat.phone)),
      service = chat && serviceFor(chat.serviceId);
    return (
      <>
        <Header
          eyebrow="WhatsApp journey"
          title="Conversations"
          subtitle="Simulate a member enquiry and see how its answers attach to a phone-number profile."
        />
        <div className="two-col">
          <Card
            title="Sample WhatsApp intake"
            subtitle="No messages are sent. Complete a service journey with sample data."
          >
            <form
              className="toolbar"
              onSubmit={(e) => {
                e.preventDefault();
                startNumber(fd(e).phone);
              }}
            >
              <label className="search">
                <Phone size={17} />
                <input
                  name="phone"
                  type="tel"
                  placeholder="Enter sample mobile number"
                  defaultValue={chat?.phone || ""}
                  key={chat?.phone || "blank"}
                  required
                />
              </label>
              <Btn variant="primary">Find number</Btn>
            </form>
            <div className="preview-chat">
              {!chat ? (
                <Empty icon={MessageCircle} title="Start with a sample number">
                  Enter a number to see the member's history and begin an
                  enquiry.
                </Empty>
              ) : (
                <>
                  <div className="chat-msg out">
                    Hello, my number is {chat.phone}.
                  </div>
                  <div className="chat-msg">
                    {p
                      ? `Welcome back${p.name ? ", " + p.name : ""}. I can see your existing profile.`
                      : "Welcome. I cannot find this number in the directory, so I will collect your details first."}
                  </div>
                  {chat.stage === "identity" ? (
                    <div className="chat-msg">
                      What is your full name and member or dependent ID?
                    </div>
                  ) : chat.stage === "service" ? (
                    <div className="chat-msg">
                      Which service do you need help with?
                    </div>
                  ) : (
                    <>
                      <div className="chat-msg out">{service?.name}</div>
                      <div className="chat-msg">
                        {service?.description}
                        <br />
                        <br />
                        {chat.stage === "complete"
                          ? "Your request has been recorded. A team member can review it and get back to you."
                          : service?.fields[chat.step]?.label}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
            {chat?.stage === "identity" && (
              <form
                className="form-grid mt-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  let v = fd(e),
                    person = {
                      phone: chat.phone,
                      name: v.name.trim(),
                      id: v.id.trim(),
                      relation: v.relation,
                      officer: v.officer.trim(),
                      services: [],
                    };
                  change((prev) => ({
                    ...prev,
                    profiles: [...prev.profiles, person],
                  }));
                  setChat({ ...chat, stage: "service" });
                }}
              >
                <Field label="Full name">
                  <input name="name" required placeholder="Sample name" />
                </Field>
                <Field label="Service / dependent ID">
                  <input name="id" required placeholder="Sample ID" />
                </Field>
                <Field label="Member or dependent">
                  <select name="relation">
                    <option>Member</option>
                    <option>Dependent</option>
                  </select>
                </Field>
                <Field label="Referring officer">
                  <input
                    name="officer"
                    placeholder="Sample officer (optional)"
                  />
                </Field>
                <div className="field wide">
                  <Btn variant="primary">Continue to services</Btn>
                </div>
              </form>
            )}
            {chat?.stage === "service" && (
              <form
                className="mt-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  setChat({
                    ...chat,
                    serviceId: fd(e).serviceId,
                    step: 0,
                    answers: {},
                    stage: "questions",
                  });
                }}
              >
                <Field label="Select service">
                  <select name="serviceId">
                    {data.services
                      .filter((s) => s.active)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                  </select>
                </Field>
                <Btn variant="primary" className="mt-3">
                  Start enquiry
                </Btn>
              </form>
            )}
            {chat?.stage === "questions" && (
              <form
                className="mt-4"
                key={`${chat.serviceId}:${chat.step}`}
                onSubmit={(e) => {
                  e.preventDefault();
                  answerQuestion(fd(e).answer);
                }}
              >
                <Field
                  label={service?.fields[chat.step]?.label || "Your answer"}
                  hint={`Question ${chat.step + 1} of ${service?.fields.length}`}
                >
                  <textarea
                    name="answer"
                    required
                    placeholder="Enter sample information"
                  />
                </Field>
                <Btn variant="primary" className="mt-3">
                  {chat.step === service.fields.length - 1
                    ? "Submit sample request"
                    : "Next question"}
                </Btn>
              </form>
            )}
            {chat?.stage === "complete" && (
              <Btn
                variant="primary"
                className="mt-4"
                onClick={() =>
                  setChat({ ...chat, stage: "service", step: 0, answers: {} })
                }
              >
                Start another enquiry
              </Btn>
            )}
          </Card>
          <Card
            title="Profile attached to this number"
            subtitle="Identity, service details, and request history."
          >
            {chat ? (
              summary(chat.phone)
            ) : (
              <Empty icon={UsersRound} title="No number selected">
                Enter a sample number to begin.
              </Empty>
            )}
            <Notice>
              This preview stores sample details only in your browser session.
              Production needs verified identity, controlled access, secure
              retention, and an authorised WhatsApp Business connection.
            </Notice>
          </Card>
        </div>
      </>
    );
  }
  function builder() {
    return (
      <>
        <Header
          eyebrow="Conversation design"
          title="Chatbot builder"
          subtitle="Give each common question a clear, approved reply."
          action={
            <Btn variant="primary" onClick={() => setModal({ type: "rule" })}>
              <Plus size={16} /> Add response rule
            </Btn>
          }
        />
        <div className="two-col">
          <Card
            title="Question → answer rules"
            subtitle={`Draft knowledge base · ${data.rules.length} rules`}
          >
            <div className="stack">
              {data.rules.map((r, i) => (
                <div className="rule" key={r.id}>
                  <div className="num">{String(i + 1).padStart(2, "0")}</div>
                  <div className="flex-1">
                    <b>{r.q}</b>
                    <p>{r.a}</p>
                    <small>
                      {r.category} · {r.status}
                    </small>
                  </div>
                  <button
                    aria-label={`Edit ${r.q}`}
                    onClick={() => setModal({ type: "rule", id: r.id })}
                  >
                    <Pencil size={16} />
                  </button>
                </div>
              ))}
            </div>
          </Card>
          <Card
            title="Try a conversation"
            subtitle="Test how a question matches your draft rules."
          >
            <div className="preview-chat">
              <div className="chat-msg">Hello! How can we help you today?</div>
              {chatTest && (
                <>
                  <div className="chat-msg out">{chatTest}</div>
                  <div className="chat-msg">
                    {findAnswer(chatTest, data.rules)}
                  </div>
                </>
              )}
            </div>
            <form
              className="toolbar"
              onSubmit={(e) => {
                e.preventDefault();
                setChatTest(fd(e).question.trim());
              }}
            >
              <label className="search">
                <input
                  name="question"
                  placeholder="Ask a sample question"
                  required
                />
              </label>
              <Btn variant="primary">Test</Btn>
            </form>
            <Notice>
              Draft responses are shown here only. Connecting the official
              WhatsApp Business channel requires separate configuration and
              approval.
            </Notice>
          </Card>
        </div>
      </>
    );
  }
  function workflow() {
    let steps = [
      [
        "Known member",
        "Match mobile or service ID against imported contacts.",
        UsersRound,
      ],
      [
        "Recognised question",
        "Use a draft response rule when a question matches.",
        MessageCircle,
      ],
      [
        "Unmatched question",
        "Collect the question and route to General enquiries for a human reply.",
        Inbox,
      ],
    ];
    return (
      <>
        <Header
          eyebrow="Journey builder"
          title="Intake workflow"
          subtitle="Set what happens when a member or dependent messages for the first time."
        />
        <div className="two-col">
          <Card
            title="Conversation journey"
            subtitle="Four stages from identification to a routed request."
          >
            <div className="tabs">
              {[
                "Questions & answers",
                "New member intake",
                "Request routing",
              ].map((t) => (
                <button
                  key={t}
                  className={intakeTab === t ? "selected" : ""}
                  onClick={() => setIntakeTab(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            {intakeTab === "Questions & answers" ? (
              <>
                <div className="workflow">
                  {steps.map(([name, description, Icon]) => (
                    <div className="step" key={name}>
                      <span className="step-icon">
                        <Icon />
                      </span>
                      <div>
                        <b>{name}</b>
                        <small>{description}</small>
                      </div>
                    </div>
                  ))}
                </div>
                <Btn
                  variant="soft"
                  className="mt-4"
                  onClick={() => navigate("Chatbot builder")}
                >
                  Edit reply rules
                </Btn>
              </>
            ) : intakeTab === "New member intake" ? (
              <>
                <p className="sub mb-4">
                  If a number is not recognised, collect these details before
                  submitting registration for review.
                </p>
                <div className="workflow">
                  {data.intake.map((q, i) => (
                    <div className="step" key={i}>
                      <span className="step-icon">{i + 1}</span>
                      <div>
                        <b>{q}</b>
                        <small>Required question</small>
                      </div>
                      <button
                        className="textlink ml-auto"
                        onClick={() => setModal({ type: "intake", index: i })}
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                </div>
                <Btn
                  variant="soft"
                  className="mt-4"
                  onClick={() => {
                    let i = data.intake.length;
                    change((prev) => ({
                      ...prev,
                      intake: [...prev.intake, "New question"],
                    }));
                    setModal({ type: "intake", index: i });
                  }}
                >
                  <Plus size={16} /> Add a question
                </Btn>
              </>
            ) : (
              <>
                <div className="workflow">
                  {data.categories.map((c) => (
                    <div className="step" key={c}>
                      <span className="step-icon">
                        <Layers3 />
                      </span>
                      <div>
                        <b>{c}</b>
                        <small>Route to the {c} desk</small>
                      </div>
                    </div>
                  ))}
                </div>
                <Btn
                  variant="soft"
                  className="mt-4"
                  onClick={() => navigate("Categories")}
                >
                  Manage categories
                </Btn>
              </>
            )}
          </Card>
          <Card
            title="What a member sees"
            subtitle="Example message sequence, ready to refine."
          >
            <div className="preview-chat">
              <div className="chat-msg">
                Namaste. Welcome to the support desk. Please share your mobile
                number or service ID so we can find your record.
              </div>
              <div className="chat-msg out">I'm a new dependent.</div>
              <div className="chat-msg">
                We can help you register. What is your full name?
              </div>
              <div className="chat-msg">
                After we collect your details, a team member will review your
                request and get back to you.
              </div>
            </div>
            <Notice>
              The acknowledgement is a draft. Messages and forms are not being
              sent to members in this preview.
            </Notice>
          </Card>
        </div>
      </>
    );
  }
  function requests() {
    const ticketStatus = (status) => status === "open" ? "Open" : status === "in_progress" ? "In progress" : "Resolved";
    return (
      <>
        <Header eyebrow="Service desk" title="Tickets" subtitle="Review member queries submitted through WhatsApp." />
        <Card title="Request queue" subtitle={`${ticketsTotal.toLocaleString()} tickets from the backend`}>
          <div className="toolbar">
            <label className="search"><Search /><input value={filter} onChange={(e) => { setFilter(e.target.value); setTicketsPage(1); }} placeholder="Search ticket, number, person or query" /></label>
            <select className="btn" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setTicketsPage(1); }} aria-label="Filter status">
              <option value="All statuses">All statuses</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
            </select>
          </div>
          {ticketsError && <div className="notice text-[#9c4d37]" role="alert">{ticketsError}</div>}
          {ticketsLoading ? <SkeletonRows columns={10} /> : <>
            <Table headers={["id", "user_id", "phone", "category_id", "category", "query_text", "status", "created_at", "updated_at", "Action"]} rows={ticketRows.map((r) => [
              <b title={r.ticket_no}>{r.id}</b>, r.user_id, r.phone, r.category_id || "—", <Badge tone="blue">{r.category || "Other"}</Badge>,
              <span title={r.query_text}>{r.query_text?.length > 70 ? `${r.query_text.slice(0, 70)}…` : r.query_text}</span>,
              <Badge tone={r.status === "open" ? "amber" : r.status === "resolved" ? "gray" : ""}>{ticketStatus(r.status)}</Badge>,
              new Date(r.created_at).toLocaleString(), new Date(r.updated_at).toLocaleString(),
              <button className="textlink" onClick={() => { setTicketSaveError(""); setModal({ type: "ticket-detail", id: r.id }); }}>Open</button>,
            ])} />
            {ticketRows.length === 0 && <Empty icon={Inbox} title="No tickets found">Try changing the search or status filter.</Empty>}
          </>}
          <Pager page={ticketsPage} pages={ticketsPages} onChange={setTicketsPage} />
        </Card>
      </>
    );
  }
  function categories() {
    return (
      <>
        <Header
          eyebrow="Routing logic"
          title="Categories"
          subtitle="Give each request type its own queue so the right team can act."
          action={
            <Btn
              variant="primary"
              onClick={() => setModal({ type: "category" })}
            >
              <Plus size={16} /> Add category
            </Btn>
          }
        />
        <div className="mini-grid">
          {data.categories.map((c) => (
            <div className="category" key={c}>
              <Layers3 />
              <b>{c}</b>
              <small>
                {data.requests.filter((r) => r.category === c).length} requests
                in this preview
              </small>
              <br />
              <Btn
                onClick={() => {
                  navigate("Tickets");
                  setFilter(c);
                }}
              >
                View queue
              </Btn>
            </div>
          ))}
        </div>
      </>
    );
  }
  function settings() {
    const saveSettings = async (event) => {
      event.preventDefault(); setSettingsSaving(true); setSettingsError("");
      try {
        const values = Object.fromEntries(new FormData(event.currentTarget).entries());
        const settings = {};
        const settingsHindi = {};
        for (const [key, value] of Object.entries(values)) {
          if (key.startsWith("hindi__")) settingsHindi[key.slice(7)] = value;
          else settings[key] = value;
        }
        const result = await updateAdminSettings(settings, settingsHindi); setSettingsRows(result.settings); say("Bot settings saved");
      } catch (err) { setSettingsError(err.message); }
      finally { setSettingsSaving(false); }
    };
    return <>
      <Header eyebrow="Workspace" title="Settings" subtitle="Manage admin access and the WhatsApp bot messages and labels." action={<Btn variant="primary" onClick={() => { setAdminUserError(""); setModal({ type: "admin-user" }); }}><Plus size={16} /> Add admin user</Btn>} />
      <Card title="Bot settings" subtitle="Values are loaded from bot_settings and saved directly to the database.">
        {settingsError && <div className="notice text-[#9c4d37]">{settingsError}</div>}
        {settingsLoading ? <div className="stack">{Array.from({ length: 8 }, (_, i) => <span className="skeleton-block" key={i} />)}</div> : <form className="form-grid mt-5" onSubmit={saveSettings}>
          {settingsRows.map(({ key, value, value_hi }) => {
            const label = key.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
            const large = String(value).length > 70 || /prompt|message|greeting/i.test(key);
            return <React.Fragment key={key}>
              <Field label={`${label} (English)`} wide={large}>
                {large ? <textarea name={key} defaultValue={value} maxLength={4096} /> : <input name={key} defaultValue={value} maxLength={4096} />}
              </Field>
              <Field label={`${label} (Hindi)`} hint="Optional. Leave blank to use the English version." wide={large}>
                {large ? <textarea name={`hindi__${key}`} defaultValue={value_hi || ""} maxLength={4096} /> : <input name={`hindi__${key}`} defaultValue={value_hi || ""} maxLength={4096} />}
              </Field>
            </React.Fragment>;
          })}
          <div className="field wide flex justify-end"><Btn variant="primary" disabled={settingsSaving || settingsLoading}>{settingsSaving ? "Saving…" : "Save bot settings"}</Btn></div>
        </form>}
      </Card>
      <div className="card mt-5"><h3>Admin account</h3><p className="sub mt-2">Signed in as {adminDisplayName} ({user.email}).</p><div className="mt-4"><Btn onClick={signOut}>Sign out</Btn></div></div>
    </>;
  }
  function modalContent() {
    if (!modal) return null;
    let close = () => {
      setModal(null);
      setPending([]);
      setImportError("");
      setContactSaveError("");
    };
    if (modal.type === "add-contact" || modal.type === "edit-contact") {
      const editing = modal.type === "edit-contact";
      return (
        <Modal
          title={editing ? "Edit contact" : "Add a number"}
          subtitle={editing ? "Update this contact’s name or phone number." : "This number will be added to the WhatsApp bot allowlist."}
          onClose={close}
        >
          <form
            className="form-grid mt-5"
            onSubmit={(e) => {
              e.preventDefault();
              saveContact(fd(e));
            }}
          >
            <Field label="Name">
              <input name="name" type="text" maxLength={200} autoComplete="name" defaultValue={modal.contact?.name || ""} required />
            </Field>
            <Field label="Phone number" hint="Include the country code, for example 919876543210.">
              <input name="phone" type="tel" autoComplete="tel" placeholder="919876543210" defaultValue={modal.contact?.phone || ""} required />
            </Field>
            {contactSaveError && <div className="notice text-[#9c4d37] field wide" role="alert">{contactSaveError}</div>}
            <div className="actions field wide">
              <Btn type="button" onClick={close}>Cancel</Btn>
              <Btn variant="primary" type="submit" disabled={contactSaving}>
                {contactSaving ? "Saving…" : editing ? "Save changes" : "Save number"}
              </Btn>
            </div>
          </form>
        </Modal>
      );
    }
    if (modal.type === "import")
      return (
        <Modal
          title="Import contacts"
          subtitle="Map your member directory from a CSV or .xlsx file."
          onClose={close}
        >
          <div className="progress">
            <span className="done" />
            <span />
            <span />
          </div>
          <div className="drop">
            <label htmlFor="upload-file">
              <Upload />
              <b>Choose a CSV or Excel file</b>
              <p>CSV or .xlsx · Up to 5 MB · First sheet only</p>
              <span className="btn soft">Browse files</span>
            </label>
            <input
              id="upload-file"
              type="file"
              accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => chooseFile(e.target.files?.[0])}
            />
          </div>
          <Notice>
            Required columns: name and phone. Phone numbers must include a country code. A preview is shown before the numbers are added to the allowlist.
          </Notice>
          {importError && (
            <div className="notice text-[#9c4d37]">{importError}</div>
          )}
          {pending.length > 0 && (
            <>
              <Notice>
                {pending.length} valid contacts found in {uploadName}. Review
                the preview below.
              </Notice>
              <Table
                headers={["NAME", "PHONE NUMBER"]}
                rows={pending.slice(0, 5).map((c) => [c.name, c.phone])}
              />
            </>
          )}
          <div className="actions">
            <Btn onClick={close}>Cancel</Btn>
            <Btn
              variant="primary"
              disabled={!pending.length || contactSaving}
              onClick={importContacts}
            >
              {contactSaving ? "Importing…" : "Import contacts"}
            </Btn>
          </div>
        </Modal>
      );
    if (modal.type === "service") {
      return (
        <ServiceEditor
          key={modal.id || "new-service"}
          service={serviceRows.find((item) => item.id === Number(modal.id)) || null}
          initialPosition={servicesMaxPosition + 1}
          saving={serviceSaving}
          error={serviceSaveError}
          onSave={saveService}
          onClose={close}
        />
      );
    }
    if (modal.type === "rule") {
      let r = data.rules.find((x) => x.id === modal.id);
      return (
        <Modal
          title={r ? "Edit response rule" : "Add response rule"}
          subtitle="Write an answer that a team member can review and approve."
          onClose={close}
        >
          <form
            className="form-grid mt-5"
            key={r?.id || "new"}
            onSubmit={(e) => {
              e.preventDefault();
              saveRule(fd(e));
            }}
          >
            <Field label="Question or trigger phrase" wide>
              <input
                name="q"
                required
                defaultValue={r?.q || ""}
                placeholder="E.g. How do I register?"
              />
            </Field>
            <Field label="Answer to send" wide>
              <textarea
                name="a"
                required
                defaultValue={r?.a || ""}
                placeholder="Write a clear, helpful reply..."
              />
            </Field>
            <Field label="Routing category">
              <select
                name="category"
                defaultValue={r?.category || data.categories[0]}
              >
                {data.categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select name="status" defaultValue={r?.status || "Draft"}>
                <option>Draft</option>
                <option>Ready for review</option>
              </select>
            </Field>
            <div className="field wide flex justify-end gap-2">
              <Btn type="button" onClick={close}>
                Cancel
              </Btn>
              <Btn variant="primary">Save rule</Btn>
            </div>
          </form>
        </Modal>
      );
    }
    if (modal.type === "ticket-detail") {
      const ticket = ticketRows.find((item) => item.id === Number(modal.id));
      return <Modal title={ticket?.ticket_no || "Ticket"} subtitle={`${ticket?.category || "Other"} · ${ticket?.created_at ? new Date(ticket.created_at).toLocaleString() : ""}`} onClose={close}>
        <div className="stack my-5"><div className="step"><b>Member</b><span className="ml-auto text-xs">{ticket?.name || "—"} · {ticket?.phone}</span></div><div className="step"><b>Query</b><span className="ml-auto text-xs">{ticket?.query_text}</span></div></div>
        <form onSubmit={async (e) => { e.preventDefault(); setTicketSaving(true); setTicketSaveError(""); try {
          const result = await updateAdminTicketStatus(ticket.id, new FormData(e.currentTarget).get("status"));
          setTicketsReload((n) => n + 1); close();
          say(result.changed ? (result.notificationQueued ? "Ticket status updated; WhatsApp message queued" : "Ticket status updated; WhatsApp message could not be queued") : "Ticket status unchanged");
        } catch (err) { setTicketSaveError(err.message); } finally { setTicketSaving(false); } }}>
          <Field label="Update status"><select name="status" defaultValue={ticket?.status} disabled={ticketSaving}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option></select></Field>
          {ticketSaveError && <div className="notice text-[#9c4d37]" role="alert">{ticketSaveError}</div>}
          <div className="actions"><Btn type="button" onClick={close} disabled={ticketSaving}>Close</Btn><Btn variant="primary" disabled={ticketSaving}>{ticketSaving ? "Saving…" : "Save status"}</Btn></div>
        </form>
      </Modal>;
    }
    if (modal.type === "admin-user") return <Modal title="Add admin user" subtitle="Create a separate sign-in for another administrator." onClose={close}>
      <form className="form-grid mt-5" onSubmit={async (e) => { e.preventDefault(); const values = fd(e); if (values.password !== values.confirmPassword) { setAdminUserError("Passwords do not match."); return; } setAdminUserSaving(true); setAdminUserError(""); try { await createAdminUser({ name: values.name, email: values.email, password: values.password }); close(); say("Admin user created"); } catch (err) { setAdminUserError(err.message); } finally { setAdminUserSaving(false); } }}>
        <Field label="Name"><input name="name" required maxLength={120} /></Field><Field label="Email"><input name="email" type="email" required maxLength={320} /></Field>
        <Field label="Password" hint="At least 12 characters."><input name="password" type="password" required minLength={12} autoComplete="new-password" /></Field><Field label="Confirm password"><input name="confirmPassword" type="password" required minLength={12} autoComplete="new-password" /></Field>
        {adminUserError && <div className="notice text-[#9c4d37] field wide">{adminUserError}</div>}<div className="actions field wide"><Btn type="button" onClick={close}>Cancel</Btn><Btn variant="primary" disabled={adminUserSaving}>{adminUserSaving ? "Creating…" : "Create admin"}</Btn></div>
      </form>
    </Modal>;
    if (modal.type === "person") {
      let p = profileFor(modal.phone) || contactFor(modal.phone);
      return (
        <Modal
          title={p?.name || "Number profile"}
          subtitle={`${modal.phone} · ${p?.relation || "Unverified"}`}
          onClose={close}
        >
          {summary(modal.phone)}
          {threadsFor(modal.phone).map((t) => (
            <div className="profile-record" key={t.reference}>
              <b>
                {t.service} · {t.reference}
              </b>
              {Object.entries(t.answers || {}).map(([k, v]) => (
                <div className="detail-row" key={k}>
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>
          ))}
          <div className="actions">
            <Btn onClick={close}>Close</Btn>
          </div>
        </Modal>
      );
    }
    if (modal.type === "category")
      return (
        <Modal
          title="Add routing category"
          subtitle="Create a destination desk for new requests."
          onClose={close}
        >
          <form
            className="mt-5"
            onSubmit={(e) => {
              e.preventDefault();
              let category = fd(e).category.trim();
              if (
                data.categories.some(
                  (c) => c.toLowerCase() === category.toLowerCase(),
                )
              ) {
                say("That category already exists");
                return;
              }
              change(
                (prev) => ({
                  ...prev,
                  categories: [...prev.categories, category],
                }),
                `Routing category ${category} added`,
              );
              close();
              say("Category added");
            }}
          >
            <Field label="Category name">
              <input
                name="category"
                required
                maxLength={50}
                placeholder="E.g. Welfare support"
              />
            </Field>
            <div className="actions">
              <Btn type="button" onClick={close}>
                Cancel
              </Btn>
              <Btn variant="primary">Add category</Btn>
            </div>
          </form>
        </Modal>
      );
    if (modal.type === "intake")
      return (
        <Modal title="Edit intake question" onClose={close}>
          <form
            className="mt-5"
            onSubmit={(e) => {
              e.preventDefault();
              let question = fd(e).question.trim();
              change(
                (prev) => ({
                  ...prev,
                  intake: prev.intake.map((x, i) =>
                    i === modal.index ? question : x,
                  ),
                }),
                "Intake question updated",
              );
              close();
              say("Question saved");
            }}
          >
            <Field label="Question or field name">
              <input
                name="question"
                required
                defaultValue={data.intake[modal.index] || ""}
              />
            </Field>
            <div className="actions">
              <Btn type="button" onClick={close}>
                Cancel
              </Btn>
              <Btn variant="primary">Save question</Btn>
            </div>
          </form>
        </Modal>
      );
  }
  if (authChecking) return <div className="auth-loading" role="status">Checking your admin session…</div>;
  if (!user) return <Login onLogin={signIn} notice={sessionNotice} />;
  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        <div>
          <p className="nav-label">WORKSPACE</p>
          <nav className="nav" ref={navRef} aria-label="Main navigation">
            {NAV.map(([name, Icon]) => (
              <button
                key={name}
                className={page === name ? "active" : ""}
                onClick={() => navigate(name)}
                aria-label={name}
              >
                <Icon />
                <span>{name}</span>
                {name === "Tickets" && (
                  <span className="count">
                    {ticketOpenCount}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>
        <div className="side-bottom">
          
          <div className="profile">
            <div className="avatar">{adminInitial}</div>
            <div>
              <b>{adminDisplayName}</b>
              <small>{user.email}</small>
            </div>
            <button title="Sign out" onClick={signOut}>
              <LogOut />
            </button>
          </div>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="crumb">
            Naman WhatsApp <span className="text-[#bac7b8] mx-2">/</span>
            <b>{page}</b>
          </div>
          <div className="top-actions">
            <span className="country-chip">
              <Flag />
              <span>INDIA</span>
            </span>
           
            
            <div className="avatar">{adminInitial}</div>
          </div>
        </header>
        <div className="content">{pageContent()}</div>
      </main>
      {modalContent()}
      <div
        id="toast"
        role="status"
        aria-live="polite"
        className={toast ? "show" : ""}
      >
        {toast}
      </div>
    </div>
  );
}
