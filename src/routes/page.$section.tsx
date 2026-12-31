import { createFileRoute } from "@tanstack/react-router";
import App from "../App";
export const Route = createFileRoute("/page/$section")({
  head: ({ params, match }) => {
    const page = params.section;
    const title =
      page === "contact"
        ? "تواصل معنا"
        : page === "areas"
          ? "دليل محافظات ومناطق مصر"
          : page === "list"
            ? "عقارات للبيع في مصر"
            : null;
    return title
      ? {
          meta: [
            { title: title + " | نور هاوس" },
            {
              name: "robots",
              content:
                match.search && Object.keys(match.search).length
                  ? "noindex"
                  : "index,follow",
            },
          ],
          links: [{ rel: "canonical", href: "/page/" + page }],
        }
      : { meta: [{ name: "robots", content: "noindex" }] };
  },
  component: () => <App section={Route.useParams().section} />,
});
