"use client";

import { SubmitEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "@/components/shared/PageLink";
import { useParams } from "next/navigation";
import { useSelector } from "react-redux";
import PaperDownload from "@/components/issuedReceipts/PaperDownload";
import PaperShare from "@/components/issuedReceipts/PaperShare";
import Button from "@/components/shared/Button";
import FormError from "@/components/shared/FormError";
import Input from "@/components/shared/Input";
import LoadingState from "@/components/shared/LoadingState";
import PageHeader from "@/components/shared/PageHeader";
import { useSnackbar } from "@/components/shell/SnackbarProvider";
import StatementPaper from "@/components/statements/StatementPaper";
import SentSheet from "@/components/today/SentSheet";
import { useHttp } from "@/hooks/useHttp";
import { useKeptAnswers } from "@/hooks/useKeptAnswers";
import { useClearOnHide, useServerData } from "@/hooks/useServerData";
import { openMessages } from "@/lib/openMessages";
import { ROUTES } from "@/constants/auth";
import { buyerPage, buyerStatementApi, buyerStatementsApi, statementFileApi } from "@/constants/buyer";
import { statementsContent } from "@/resources/statements";
import { RootState } from "@/store/redux";
import { SendablePaper } from "@/types/issuedReceipt";
import { ServerScreenProps } from "@/types/serverData";
import { BuyerStatement, MadeStatement, StatementData } from "@/types/statement";
import { SentQuestion } from "@/types/today";
import { formText } from "@/utils/auth";
import { checkedLately } from "@/utils/message";
import { HttpMethod, LoadingShape } from "@/utils/enum";

// /buyers/[id]/statement: what a buyer bought, paid and still owes, as at a
// chosen day (17 §A5): choose the day, read it, make it, share it.
export default function StatementPage({ initial, pending }: ServerScreenProps<[StatementData]>) {
  const { id } = useParams<{ id: string }>();
  const server = useServerData(initial);
  const [statement, setStatement] = useState<BuyerStatement | null>(server.first?.[0].statement ?? null);
  const [made, setMade] = useState<MadeStatement | null>(null);
  const [hasChanged, setHasChanged] = useState(false);
  const read = useHttp();
  const make = useHttp();
  const snackbar = useSnackbar();
  useClearOnHide(() => {
    setStatement(null);
    setMade(null);
  });

  const { sendHttpRequest } = read;
  const readDay = useCallback(
    (asOf: string | undefined, then: (found: BuyerStatement) => void) =>
      sendHttpRequest({ requestConfig: { url: buyerStatementApi(id), method: HttpMethod.Get, ...(asOf && { params: { asOf } }) }, successRes: (res) => then((res.data.data as StatementData).statement) }),
    [sendHttpRequest, id]
  );
  useEffect(() => {
    if (pending || server.takeServer()) return;
    readDay(undefined, setStatement);
    // takeServer is this screen's own; it never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readDay, pending]);

  // When the server last said that the made one still stands.
  const checkedAt = useRef(0);
  const isFresh = () => {
    if (!made || checkedLately(checkedAt.current)) return true;
    snackbar.show({ message: statementsContent.checkingAgain });
    void readDay(made.asOf, (found) => {
      setStatement(found);
      if (JSON.stringify(found.paper) === JSON.stringify(made.paper)) checkedAt.current = Date.now();
      else {
        setMade(null);
        setHasChanged(true);
      }
    });
    return false;
  };

  // "Did you send it?": after sharing, and again on coming back to a page the
  // phone had closed.
  const userId = useSelector((state: RootState) => state.auth.user?.id);
  const [asked, setAsked] = useState<SentQuestion | null>(null);
  const [askedOnce, setAskedOnce] = useState(false);
  useEffect(() => {
    if (!userId || askedOnce) return;
    // Known only in the browser, after the first paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAskedOnce(true);
    setAsked(openMessages.of(userId).find((row) => !row.answered && row.statementId && row.buyer.id === id) ?? null);
  }, [userId, askedOnce, id]);
  useKeptAnswers(useCallback(() => undefined, []));

  const show = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const asOf = formText(new FormData(event.currentTarget), "asOf");
    if (!asOf) return;
    setMade(null);
    setHasChanged(false);
    void readDay(asOf, setStatement);
  };
  const makeIt = () =>
    make.sendHttpRequest({
      requestConfig: { url: buyerStatementsApi(id), method: HttpMethod.Post, body: { asOf: statement!.asOf } },
      successRes: (res) => {
        const next = res.data.data.statement as MadeStatement;
        checkedAt.current = Date.now();
        setHasChanged(false);
        setMade(next);
        setStatement((was) => was && { ...was, paper: next.paper });
      },
    });

  const paper = useMemo<SendablePaper | null>(
    () =>
      made && statement
        ? {
            buyer: statement.buyer, ref: { statementId: made.id }, headline: statementsContent.headline(made.paper.asAt), fileUrl: statementFileApi(id, made.id),
            fileName: statementsContent.fileName(made.asOf), shareLabel: statementsContent.share, downloadLabel: statementsContent.download,
          }
        : null,
    [made, statement, id]
  );

  const head = (
    <>
      <Link href={statement?.buyer.isRemoved ? ROUTES.COLLECTIONS : buyerPage(id)} className="mb-2 inline-flex min-h-12 items-center text-c14 font-inter-600 text-c1a5c48 underline underline-offset-4">
        {statement?.buyer.isRemoved ? statementsContent.backToCollections : statementsContent.back}
      </Link>
      <PageHeader title={statementsContent.title} description={statementsContent.description} />
    </>
  );
  if (!statement) {
    return (
      <div data-ui-m>
        {head}
        {read.error ? <FormError message={read.error} /> : <LoadingState message={statementsContent.loading} shape={LoadingShape.Card} />}
      </div>
    );
  }

  const again = (
    <div role="alert" className="flex flex-col gap-3">
      <p className="text-c16 text-cb42318">{statementsContent.changed}</p>
      <Button className="sm:self-start" isLoading={make.isLoading} onClick={makeIt}>
        {statementsContent.makeAgain}
      </Button>
    </div>
  );
  return (
    <div data-ui-m>
      {head}
      <div className="flex max-w-2xl flex-col gap-4">
        <form onSubmit={show} aria-label={statementsContent.chooseDay} className="grid grid-cols-[1fr_auto] items-end gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6" noValidate>
          <Input key={statement.asOf} label={statementsContent.day} name="asOf" type="date" max={statement.today} defaultValue={statement.asOf} className="tabular-nums" required />
          <Button type="submit" isLoading={read.isLoading}>
            {statementsContent.show}
          </Button>
        </form>
        <FormError message={make.error ?? read.error} />
        {statement.paper ? (
          <>
            <section aria-label={statementsContent.shareTitle} className="flex flex-col gap-3 rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
              <h2 className="text-c18 font-inter-700 text-c0f172a">{statementsContent.shareTitle}</h2>
              {made && paper && !made.message ? (
                // Nobody to send it to: their details were removed.
                <PaperDownload key={made.id} paper={paper} />
              ) : made?.message && paper ? (
                <PaperShare key={made.id} paper={paper} message={made.message} isFresh={isFresh} onAsk={setAsked} whenChanged={again} />
              ) : hasChanged ? (
                again
              ) : (
                <>
                  <p className="text-c14 text-c5b6b80">{statementsContent.makeHint}</p>
                  <Button className="sm:self-start" isLoading={make.isLoading} onClick={makeIt}>
                    {statementsContent.make}
                  </Button>
                </>
              )}
            </section>
            <section aria-label={statement.paper.asAt} className="rounded-c12 border border-ce2e8f0 bg-cffffff p-4 shadow-card sm:p-6">
              <StatementPaper paper={statement.paper} />
            </section>
          </>
        ) : (
          <p className="rounded-c12 border border-ce2e8f0 bg-cffffff p-4 text-c16 text-c334155 shadow-card sm:p-6">{statement.why}</p>
        )}
      </div>
      <SentSheet
        question={asked}
        onClose={() => setAsked(null)}
        onAnswered={(_, __, message) => {
          setAsked(null);
          snackbar.show({ message });
        }}
      />
    </div>
  );
}
