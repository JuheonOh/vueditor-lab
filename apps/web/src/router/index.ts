import { createRouter, createWebHistory } from "vue-router";
import PlaygroundView from "@/views/PlaygroundView.vue";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      name: "playground",
      component: PlaygroundView,
    },
    {
      path: "/s/:snippetId",
      name: "snippet",
      component: PlaygroundView,
      props: true,
    },
  ],
});

export default router;
