import {
  AtSign,
  ChevronLeft,
  Clock,
  Globe,
  Heart,
  Info,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShieldCheck,
  Utensils,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { loadSession } from "@/core/auth/authSession";
import { useFavorites } from "@/features/Favoritos/favorites.store";
import { useUserRestrictions } from "@/features/Perfil/hooks/useUserRestrictions";
import { AppShell } from "@/layouts/AppShell";

import {
  addressLine,
  availabilityView,
  complianceLabel,
  directionsUrl,
  galleryUrls,
  instagramView,
  phoneHref,
  safeWebUrl,
  whatsappHref,
} from "./domain/establishmentView";
import type { Branch, EstablishmentDetail } from "./domain/establishments.types";
import { useEstablishmentDetail } from "./hooks/useEstablishmentDetail";
import { ReviewsSection } from "./ReviewsSection";
import { getRestrictionStyle } from "./restrictionStyle";

interface RestaurantDetailScreenProps {
  /** Slug del establecimiento; sin él no hay detalle real que consultar. */
  slug: string | null;
  onBack: () => void;
  onNavigate: (screen: string) => void;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-3 text-[16px] font-extrabold tracking-[-0.01em] text-[#394032]">{title}</h2>
      {children}
    </section>
  );
}

const linkRow =
  "flex items-center gap-3 px-4 py-3 text-[12.5px] transition hover:bg-cream";

function BranchCard({
  branch,
  userRestrictionIds,
}: {
  branch: Branch;
  userRestrictionIds: readonly string[];
}) {
  const availability = availabilityView(branch.availability);
  const address = addressLine(branch.address);
  const directions = directionsUrl(branch);
  const phone = branch.contact?.phone ?? null;
  const whatsApp = branch.contact?.whatsApp ?? null;
  const email = branch.contact?.email?.trim() || null;
  const restrictions = branch.restrictions ?? [];

  return (
    <li className="rounded-[20px] bg-white p-4 ring-1 ring-sage/15">
      <h3 className="text-[14px] font-extrabold">{branch.name?.trim() || "Sede"}</h3>

      {address && (
        <p className="mt-1 flex items-start gap-1.5 text-[12px] text-[#394032]/70">
          <MapPin size={14} className="mt-px shrink-0 text-sage" />
          {address}
        </p>
      )}

      <p
        className={`mt-1 flex items-start gap-1.5 text-[12px] font-bold ${
          availability.open ? "text-leaf" : "text-[#394032]/60"
        }`}
      >
        <Clock size={14} className="mt-px shrink-0 text-sage" />
        {availability.text}
      </p>
      {availability.hours && (
        <p className="ml-[20px] text-[11.5px] text-[#394032]/60">Hoy: {availability.hours}</p>
      )}

      {(directions || phone || whatsApp || email) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {directions && (
            <a
              href={directions}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 rounded-full bg-leaf px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:opacity-90"
            >
              <Navigation size={13} /> Cómo llegar
            </a>
          )}
          {phone && phoneHref(phone) && (
            <a
              href={phoneHref(phone) ?? undefined}
              className="flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-[11px] font-extrabold text-sage transition hover:bg-sage/10"
            >
              <Phone size={13} /> {phone}
            </a>
          )}
          {whatsApp && whatsappHref(whatsApp) && (
            <a
              href={whatsappHref(whatsApp) ?? undefined}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-[11px] font-extrabold text-sage transition hover:bg-sage/10"
            >
              <MessageCircle size={13} /> WhatsApp
            </a>
          )}
          {email && (
            <a
              href={`mailto:${email}`}
              className="flex max-w-full items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-[11px] font-extrabold text-sage transition hover:bg-sage/10"
            >
              <Mail size={13} className="shrink-0" />
              <span className="truncate">{email}</span>
            </a>
          )}
        </div>
      )}

      {restrictions.length > 0 && (
        <ul className="mt-3 space-y-2">
          {restrictions.map((restriction) => {
            const name = restriction.name?.trim() || "Restricción";
            const { color, textColor, Icon } = getRestrictionStyle(name);
            const level = complianceLabel(restriction);
            const isMine = userRestrictionIds.includes(restriction.id);

            return (
              <li
                key={restriction.id}
                className={`flex items-start gap-3 rounded-[16px] p-2.5 ring-1 ${
                  isMine ? "bg-leaf/10 ring-leaf/30" : "bg-white ring-sage/15"
                }`}
              >
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full ring-1 ring-sage/10"
                  style={{ backgroundColor: color, color: textColor }}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[12.5px] font-extrabold">{name}</span>
                    {level && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold ${
                          restriction.complianceLevel === 1 ? "bg-leaf text-white" : "bg-cream text-sage"
                        }`}
                      >
                        {level}
                      </span>
                    )}
                    {restriction.isCertified && (
                      <span className="flex items-center gap-1 rounded-full bg-sage px-2 py-0.5 text-[9px] font-extrabold text-white">
                        <ShieldCheck size={10} strokeWidth={2.4} /> Certificado
                      </span>
                    )}
                    {isMine && <span className="text-[9.5px] font-bold text-leaf">Tu restricción</span>}
                  </span>
                  {restriction.description?.trim() && (
                    <span className="mt-0.5 block text-[11px] leading-[1.45] text-[#394032]/60">
                      {restriction.description.trim()}
                    </span>
                  )}
                  {restriction.observation?.trim() && (
                    <span className="mt-0.5 block text-[11px] italic leading-[1.45] text-[#394032]/60">
                      {restriction.observation.trim()}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

function Hero({
  images,
  name,
  favorite,
  onBack,
  onFavorite,
}: {
  images: string[];
  name: string;
  favorite: boolean;
  onBack: () => void;
  onFavorite: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const available = images.filter((url) => !failed.includes(url));
  const current = available[Math.min(index, Math.max(available.length - 1, 0))];

  return (
    <div className="relative h-[250px] overflow-hidden bg-cream">
      {current ? (
        <img
          src={current}
          alt={name}
          onError={() => setFailed((list) => [...list, current])}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="grid h-full w-full place-items-center text-sage/40">
          <Utensils size={56} strokeWidth={1.4} aria-hidden="true" />
        </span>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#394032]/30 via-transparent to-[#394032]/10" />

      <button
        type="button"
        onClick={onBack}
        aria-label="Volver"
        className="absolute left-4 top-5 grid h-10 w-10 place-items-center rounded-full bg-white/95 text-[#394032] shadow-[0_4px_12px_rgba(57,64,50,0.18)] transition hover:scale-105"
      >
        <ChevronLeft size={21} />
      </button>

      <button
        type="button"
        onClick={onFavorite}
        aria-pressed={favorite}
        aria-label={favorite ? "Quitar de favoritos" : "Agregar a favoritos"}
        className={`absolute right-4 top-5 grid h-10 w-10 place-items-center rounded-full shadow-[0_4px_12px_rgba(57,64,50,0.18)] transition hover:scale-105 ${
          favorite ? "bg-rose text-white" : "bg-white/95 text-[#394032]"
        }`}
      >
        <Heart size={18} fill={favorite ? "currentColor" : "none"} />
      </button>

      {available.length > 1 && (
        <div className="absolute inset-x-0 bottom-9 flex justify-center gap-1.5">
          {available.map((url, position) => (
            <button
              key={url}
              type="button"
              onClick={() => setIndex(position)}
              aria-label={`Ver imagen ${position + 1}`}
              aria-current={url === current}
              className={`h-1.5 rounded-full transition-all ${
                url === current ? "w-5 bg-white" : "w-1.5 bg-white/60"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function DetailBody({
  detail,
  onBack,
}: {
  detail: EstablishmentDetail;
  onBack: () => void;
}) {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { restrictions: userRestrictions, chips } = useUserRestrictions();
  const sessionUser = loadSession()?.user;
  const authorName =
    [sessionUser?.name, sessionUser?.lastName?.charAt(0) ? `${sessionUser.lastName.charAt(0)}.` : ""]
      .filter(Boolean)
      .join(" ") || "Tú";

  const name = detail.name?.trim() || "Restaurante";
  const branches = detail.branches ?? [];
  const favorite = isFavorite(detail.id);
  const userRestrictionIds = chips.map((chip) => chip.id);

  const cities = [
    ...new Set(branches.map((branch) => branch.address?.city?.trim()).filter((city): city is string => !!city)),
  ];
  const diets = [
    ...new Set(
      branches.flatMap((branch) => (branch.restrictions ?? []).map((item) => item.name?.trim() ?? "")),
    ),
  ].filter((diet) => diet !== "");
  const services = [
    ...new Map(
      branches
        .flatMap((branch) => branch.services ?? [])
        .filter((service) => service.name?.trim())
        .map((service) => [service.id, service.name?.trim() ?? ""] as const),
    ).values(),
  ];

  const website = safeWebUrl(detail.website);
  const instagram = instagramView(detail.instagram);
  const generalPhone = detail.contactPhone?.trim() || null;
  const generalEmail = detail.contactEmail?.trim() || null;
  const subtitle = [detail.category?.name?.trim(), ...cities].filter(Boolean).join(" · ");

  return (
    <main className="relative min-h-full bg-white pb-28 text-[#394032]">
      <Hero
        images={galleryUrls(detail)}
        name={name}
        favorite={favorite}
        onBack={onBack}
        onFavorite={() => toggleFavorite(detail.id)}
      />

      <div className="relative -mt-7 rounded-t-[30px] bg-white px-5 pt-6">
        <h1 className="text-[25px] font-black leading-[1.1] tracking-[-0.03em]">{name}</h1>

        {subtitle && <p className="mt-1.5 text-[12px] text-[#394032]/60">{subtitle}</p>}
        {branches.length > 1 && (
          <p className="mt-1 text-[12px] font-bold text-sage">{branches.length} sedes</p>
        )}

        {detail.description?.trim() && (
          <Section title="Sobre el lugar">
            <p className="text-[12.5px] leading-[1.6] text-[#394032]/70">{detail.description.trim()}</p>
          </Section>
        )}

        <Section title={branches.length === 1 ? "Sede" : "Sedes"}>
          {branches.length === 0 ? (
            <p className="text-[12.5px] text-[#394032]/60">Todavía no hay sedes cargadas.</p>
          ) : (
            <ul className="space-y-3">
              {branches.map((branch) => (
                <BranchCard key={branch.id} branch={branch} userRestrictionIds={userRestrictionIds} />
              ))}
            </ul>
          )}
        </Section>

        <ReviewsSection
          restaurantId={detail.id}
          diets={diets}
          userRestrictions={userRestrictions}
          authorName={authorName}
        />

        {(website || instagram || generalPhone || generalEmail) && (
          <Section title="Contacto">
            <div className="divide-y divide-sage/10 overflow-hidden rounded-[18px] ring-1 ring-sage/15">
              {website && (
                <a href={website} target="_blank" rel="noreferrer" className={linkRow}>
                  <Globe size={17} className="shrink-0 text-sage" />
                  <span className="min-w-0 truncate">{website.replace(/^https?:\/\//, "")}</span>
                </a>
              )}
              {instagram && (
                <a href={instagram.url} target="_blank" rel="noreferrer" className={linkRow}>
                  <AtSign size={17} className="shrink-0 text-sage" />
                  <span>@{instagram.handle}</span>
                </a>
              )}
              {generalPhone && phoneHref(generalPhone) && (
                <a href={phoneHref(generalPhone) ?? undefined} className={linkRow}>
                  <Phone size={17} className="shrink-0 text-sage" />
                  <span>{generalPhone}</span>
                </a>
              )}
              {generalEmail && (
                <a href={`mailto:${generalEmail}`} className={linkRow}>
                  <Mail size={17} className="shrink-0 text-sage" />
                  <span className="min-w-0 truncate">{generalEmail}</span>
                </a>
              )}
            </div>
          </Section>
        )}

        {services.length > 0 && (
          <Section title="Servicios">
            <ul className="flex flex-wrap gap-2">
              {services.map((service) => (
                <li
                  key={service}
                  className="rounded-full bg-cream px-3 py-1.5 text-[11px] font-semibold text-[#394032]/75"
                >
                  {service}
                </li>
              ))}
            </ul>
          </Section>
        )}

        <p className="mt-6 flex gap-2 rounded-[16px] bg-cream p-3 text-[10.5px] leading-[1.5] text-[#394032]/65">
          <Info size={14} className="mt-px shrink-0 text-sage" />
          La información la declara cada restaurante y cada sede tiene su propio nivel de cumplimiento. Si tienes
          una alergia severa, confirma siempre con el personal antes de pedir.
        </p>
      </div>
    </main>
  );
}

export function RestaurantDetailScreen({ slug, onBack, onNavigate }: RestaurantDetailScreenProps) {
  const state = useEstablishmentDetail(slug);

  return (
    <AppShell activeTab="home" onNavigate={onNavigate}>
      {state.status === "ready" ? (
        <DetailBody detail={state.detail} onBack={onBack} />
      ) : (
        <main className="relative min-h-full bg-white text-[#394032]">
          <div className="px-5 pt-7">
            <button
              type="button"
              onClick={onBack}
              aria-label="Volver"
              className="grid h-10 w-10 place-items-center rounded-full bg-cream text-sage transition hover:scale-105"
            >
              <ChevronLeft size={21} />
            </button>
          </div>

          {state.status === "loading" ? (
            <p role="status" className="px-5 py-16 text-center text-[13px] font-semibold text-[#7D846F]">
              Cargando restaurante…
            </p>
          ) : (
            <div role="alert" className="px-5 py-16 text-center">
              <p className="text-[13px] font-semibold text-[#7D846F]">
                {state.notFound
                  ? "No encontramos este restaurante."
                  : "No pudimos cargar el restaurante. Intenta nuevamente."}
              </p>
              {!state.notFound && (
                <button
                  type="button"
                  onClick={state.reload}
                  className="mt-3 h-[40px] rounded-full bg-leaf px-6 text-[12px] font-extrabold text-white transition hover:scale-[1.02]"
                >
                  Reintentar
                </button>
              )}
            </div>
          )}
        </main>
      )}
    </AppShell>
  );
}
