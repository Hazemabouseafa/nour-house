import { ArrowUp, Plus } from "lucide-react";
import { Brand } from "./Brand";
import { InstallButton } from "./Install";
export function HomeFooter({
  contact,
  add,
  about,
  signed,
}: {
  add: () => void;
  about?: string;
  signed: boolean;
  contact: boolean;
}) {
  return (
    <footer className="homeEnd">
      <div className="endContents">
        <div className="endLead">
          <div>
            <a href="/" aria-label="نور هاوس">
              <Brand />
            </a>
            {about && <p>{about}</p>}
          </div>
          <nav aria-label="روابط نور هاوس">
            <a href="/page/list">كل العقارات</a>
            <a href="/page/areas">دليل المحافظات</a>
            <a href="/page/favorites">المفضلة</a>
            <a href="/page/services">خدماتنا</a>
            {contact && <a href="/page/contact">تواصل معنا</a>}
          </nav>
          <div className="endActions">
            <button onClick={add}>
              <Plus aria-hidden />
              أضف عقارك
            </button>
            <a href={signed ? "/page/home" : "/page/login"}>
              {signed ? "حسابي" : "تسجيل الدخول"}
            </a>
          </div>
        </div>
        <div className="endBase">
          <a href="/page/privacy">الشروط والخصوصية</a>
          <InstallButton />
          <button
            onClick={() =>
              window.scrollTo({
                top: 0,
                behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                  ? "instant"
                  : "smooth",
              })
            }
          >
            للأعلى <ArrowUp aria-hidden />
          </button>
        </div>
      </div>
    </footer>
  );
}
