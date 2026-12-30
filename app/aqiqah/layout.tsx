import SuaraKlik from "./SuaraKlik";

// Halaman Aqiqah & formnya: bunyi klik seperti halaman reservasi
export default function AqiqahLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SuaraKlik />
      {children}
    </>
  );
}
