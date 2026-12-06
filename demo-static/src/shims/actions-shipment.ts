import { uploadDocAction, sendMessageAction, payAction as settle } from "../../../src/app/actions/shipment";
import { navigate } from "./router";

export { uploadDocAction, sendMessageAction };

/** Opens the demo checkout instead of Paystack. The checkout calls settlePayment. */
export async function payAction(fd: FormData) {
  navigate(`/pay/${String(fd.get("payment_id"))}`);
}
export const settlePayment = settle;
