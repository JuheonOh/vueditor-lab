import { describe, expect, test } from "vitest";
import { mount } from "@vue/test-utils";
import AppModal from "@/components/ui/AppModal.vue";

describe("AppModal", () => {
  test("renders when open", () => {
    const wrapper = mount(AppModal, {
      props: {
        open: true,
        title: "modal title",
      },
      slots: {
        default: "<p>body</p>",
      },
    });

    expect(wrapper.text()).toContain("modal title");
    expect(wrapper.text()).toContain("body");
  });

  test("emits close event from close button", async () => {
    const wrapper = mount(AppModal, {
      props: {
        open: true,
      },
    });

    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("close")).toBeTruthy();
  });

  test("closes when clicking backdrop", async () => {
    const wrapper = mount(AppModal, {
      props: {
        open: true,
      },
    });

    const backdrop = wrapper.find("div.fixed");
    await backdrop.trigger("mousedown");
    await backdrop.trigger("click");

    expect(wrapper.emitted("close")).toBeTruthy();
  });

  test("does not close when drag ends outside modal", async () => {
    const wrapper = mount(AppModal, {
      props: {
        open: true,
      },
      slots: {
        default: "<input value='https://example.com' />",
      },
    });

    const modalPanel = wrapper.find("section");
    const backdrop = wrapper.find("div.fixed");

    await modalPanel.trigger("mousedown");
    await backdrop.trigger("mouseup");
    await backdrop.trigger("click");

    expect(wrapper.emitted("close")).toBeFalsy();
  });
});