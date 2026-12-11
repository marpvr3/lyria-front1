
import type {
  ComponentType,
  ReactNode,
  SVGProps,
} from "react";

export type RestrictionIcon =
  ComponentType<
    SVGProps<SVGSVGElement>
  >;

function BaseIcon({
  children,
  ...props
}: SVGProps<SVGSVGElement> & {
  children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {children}
    </svg>
  );
}

export function SinTaccIcon(
  props: SVGProps<SVGSVGElement>,
) {
  return (
    <BaseIcon {...props}>
      <path d="M12 20V5" />

      <path d="M12 9C9 8.5 7.5 7 7 5.5C10 5.8 11.4 7.2 12 9Z" />

      <path d="M12 13C9 12.5 7.5 11 7 9.5C10 9.8 11.4 11.2 12 13Z" />

      <path d="M12 17C15 16.5 16.5 15 17 13.5C14 13.8 12.6 15.2 12 17Z" />

      <path
        d="M5 20L19 4"
        strokeWidth="2.2"
      />
    </BaseIcon>
  );
}

export function SugarFreeIcon(
  props: SVGProps<SVGSVGElement>,
) {
  return (
    <BaseIcon {...props}>
      <path d="M7 9.5L12 6.5L17 9.5V15.5L12 18.5L7 15.5V9.5Z" />

      <path d="M7 9.5L12 12.5L17 9.5" />

      <path d="M12 12.5V18.5" />

      <path
        d="M5 20L19 4"
        strokeWidth="2.2"
      />
    </BaseIcon>
  );
}

export function NutFreeIcon(
  props: SVGProps<SVGSVGElement>,
) {
  return (
    <BaseIcon {...props}>
      <path d="M14.5 4.8C17.8 6.2 19 10.1 17.8 14.2C16.6 18.1 13.5 20.4 10.3 19.4C7.1 18.4 5.6 15 6.4 11.5C7.2 7.8 10.5 3.1 14.5 4.8Z" />

      <path d="M10 10.5C11.4 9.6 13.4 9.8 14.5 11.2" />

      <path
        d="M5 20L19 4"
        strokeWidth="2.2"
      />
    </BaseIcon>
  );
}
